package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

const (
	sessionCookieName = "devboard_session"
	csrfCookieName    = "devboard_csrf"
	loginWindow       = 15 * time.Minute
	loginLimit        = 5
)

type Principal struct {
	ID       int    `json:"id"`
	Name     string `json:"name"`
	Username string `json:"username"`
	Email    string `json:"email"`
	Role     string `json:"role"`
}

type account struct {
	Principal
	PasswordHash string
	Active       bool
}

type loginAttempt struct {
	started time.Time
	count   int
}

var (
	sessionTTL          = 12 * time.Hour
	sessionCookieSecure bool
	allowedOrigins      = map[string]struct{}{}
	rateMu              sync.Mutex
	loginAttempts       = map[string]loginAttempt{}
	dummyPasswordHash   []byte
)

func init() {
	random := make([]byte, 32)
	if _, err := rand.Read(random); err != nil {
		panic("initialize password comparison: " + err.Error())
	}
	var err error
	dummyPasswordHash, err = bcrypt.GenerateFromPassword(random, bcrypt.DefaultCost)
	if err != nil {
		panic("initialize password comparison: " + err.Error())
	}
}

func loadAuthConfig() error {
	if raw := env("SESSION_TTL", "12h"); raw != "" {
		ttl, err := time.ParseDuration(raw)
		if err != nil || ttl < time.Microsecond {
			return fmt.Errorf("SESSION_TTL must be at least one microsecond")
		}
		sessionTTL = ttl
	}
	secure, err := strconv.ParseBool(env("SESSION_COOKIE_SECURE", "true"))
	if err != nil {
		return fmt.Errorf("SESSION_COOKIE_SECURE must be true or false")
	}
	sessionCookieSecure = secure
	allowedOrigins = map[string]struct{}{}
	for _, value := range strings.Split(env("AUTH_ALLOWED_ORIGINS", ""), ",") {
		value = strings.TrimSpace(value)
		if value == "" {
			continue
		}
		origin, err := url.Parse(value)
		if err != nil || origin.Host == "" || origin.User != nil || origin.RawQuery != "" ||
			origin.Fragment != "" || origin.Path != "" ||
			(origin.Scheme != "http" && origin.Scheme != "https") {
			return fmt.Errorf("AUTH_ALLOWED_ORIGINS must contain comma-separated HTTP(S) origins")
		}
		allowedOrigins[origin.Scheme+"://"+strings.ToLower(origin.Host)] = struct{}{}
	}
	return nil
}

func login(c *gin.Context) {
	var body struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 1<<20)
	if err := c.ShouldBindJSON(&body); err != nil || body.Username == "" || body.Password == "" || len(body.Username) > 128 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "username and password are required"})
		return
	}

	key := loginRateKey(c, body.Username)
	if !allowLogin(key, time.Now()) {
		c.JSON(http.StatusTooManyRequests, gin.H{"error": "too many login attempts"})
		return
	}

	var user account
	err := db.QueryRowContext(c.Request.Context(),
		`SELECT id, name, username, email, password_hash, role, is_active
		 FROM users WHERE username = $1`, body.Username,
	).Scan(&user.ID, &user.Name, &user.Username, &user.Email, &user.PasswordHash, &user.Role, &user.Active)
	if err != nil && err != sql.ErrNoRows {
		fail(c, err)
		return
	}
	passwordHash := dummyPasswordHash
	if err == nil {
		passwordHash = []byte(user.PasswordHash)
	}
	passwordErr := bcrypt.CompareHashAndPassword(passwordHash, []byte(body.Password))
	if err == sql.ErrNoRows || passwordErr != nil || !user.Active {
		recordLoginFailure(key, time.Now())
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid username or password"})
		return
	}
	clearLoginFailures(key)

	sessionToken, err := randomToken()
	if err != nil {
		fail(c, err)
		return
	}
	csrfToken, err := randomToken()
	if err != nil {
		fail(c, err)
		return
	}
	createdAt := time.Now().UTC()
	expiresAt := createdAt.Add(sessionTTL)
	_, err = db.ExecContext(c.Request.Context(),
		`INSERT INTO sessions (user_id, token_hash, created_at, expires_at)
		 VALUES ($1, $2, $3, $4)`,
		user.ID, hashToken(sessionToken), createdAt, expiresAt)
	if err != nil {
		fail(c, err)
		return
	}

	setSessionCookie(c, sessionToken, expiresAt)
	setCSRFCookie(c, csrfToken, expiresAt)
	c.JSON(http.StatusOK, gin.H{"user": user.Principal, "csrf_token": csrfToken})
}

func logout(c *gin.Context) {
	raw, err := c.Cookie(sessionCookieName)
	if err == nil {
		if _, err := db.ExecContext(c.Request.Context(),
			`DELETE FROM sessions WHERE token_hash = $1`, hashToken(raw)); err != nil {
			fail(c, err)
			return
		}
	}
	clearCookie(c, sessionCookieName, true)
	clearCookie(c, csrfCookieName, false)
	c.Status(http.StatusNoContent)
}

func currentUser(c *gin.Context) {
	csrfToken, _ := c.Cookie(csrfCookieName)
	c.JSON(http.StatusOK, gin.H{"user": currentPrincipal(c), "csrf_token": csrfToken})
}

func verifyAuthentication(c *gin.Context) {
	principal := currentPrincipal(c)
	c.Header("X-Auth-User-ID", strconv.Itoa(principal.ID))
	c.Header("X-Auth-User", principal.Username)
	c.Header("X-Auth-Role", principal.Role)
	c.Status(http.StatusNoContent)
}

func authenticate(c *gin.Context) {
	raw, err := c.Cookie(sessionCookieName)
	if err != nil || raw == "" {
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "authentication required"})
		return
	}
	var user Principal
	err = db.QueryRowContext(c.Request.Context(),
		`SELECT u.id, u.name, u.username, u.email, u.role
		 FROM sessions s JOIN users u ON u.id = s.user_id
		 WHERE s.token_hash = $1 AND s.expires_at > NOW() AND u.is_active = TRUE
		   AND u.role IN ('admin', 'employee')`,
		hashToken(raw),
	).Scan(&user.ID, &user.Name, &user.Username, &user.Email, &user.Role)
	if err == sql.ErrNoRows {
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "authentication required"})
		return
	}
	if err != nil {
		fail(c, err)
		c.Abort()
		return
	}
	c.Set("principal", user)
	c.Next()
}

func requireRole(role string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if currentPrincipal(c).Role != role {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "insufficient permissions"})
			return
		}
		c.Next()
	}
}

func requireSameOrigin(c *gin.Context) {
	if !sameOrigin(c) {
		c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "same-origin request required"})
		return
	}
	c.Next()
}

func requireCSRF(c *gin.Context) {
	if !sameOrigin(c) {
		c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "same-origin request required"})
		return
	}
	cookie, err := c.Cookie(csrfCookieName)
	header := c.GetHeader("X-CSRF-Token")
	if err != nil || cookie == "" || header == "" || subtle.ConstantTimeCompare([]byte(cookie), []byte(header)) != 1 {
		c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "valid CSRF token required"})
		return
	}
	c.Next()
}

func sameOrigin(c *gin.Context) bool {
	raw := c.GetHeader("Origin")
	if raw == "" {
		if referer := c.GetHeader("Referer"); referer != "" {
			if parsed, err := url.Parse(referer); err == nil {
				raw = parsed.Scheme + "://" + parsed.Host
			}
		}
	}
	origin, err := url.Parse(raw)
	expectedHost := c.GetHeader("X-Forwarded-Host")
	if expectedHost == "" {
		expectedHost = c.Request.Host
	}
	if err != nil || origin.Host == "" || origin.User != nil || origin.RawQuery != "" ||
		origin.Fragment != "" || origin.Path != "" ||
		(origin.Scheme != "http" && origin.Scheme != "https") {
		return false
	}
	matchesHost := !strings.Contains(expectedHost, ",") && strings.EqualFold(origin.Host, expectedHost)
	_, matchesConfiguredOrigin := allowedOrigins[origin.Scheme+"://"+strings.ToLower(origin.Host)]
	if !matchesHost && !matchesConfiguredOrigin {
		return false
	}
	return !sessionCookieSecure || origin.Scheme == "https"
}

func currentPrincipal(c *gin.Context) Principal {
	value, _ := c.Get("principal")
	principal, _ := value.(Principal)
	return principal
}

func setSessionCookie(c *gin.Context, token string, expiresAt time.Time) {
	http.SetCookie(c.Writer, &http.Cookie{
		Name: sessionCookieName, Value: token, Path: "/", Expires: expiresAt,
		MaxAge: int(time.Until(expiresAt).Seconds()), HttpOnly: true,
		Secure: sessionCookieSecure, SameSite: http.SameSiteLaxMode,
	})
}

func setCSRFCookie(c *gin.Context, token string, expiresAt time.Time) {
	http.SetCookie(c.Writer, &http.Cookie{
		Name: csrfCookieName, Value: token, Path: "/", Expires: expiresAt,
		MaxAge: int(time.Until(expiresAt).Seconds()), Secure: sessionCookieSecure,
		SameSite: http.SameSiteLaxMode,
	})
}

func clearCookie(c *gin.Context, name string, httpOnly bool) {
	http.SetCookie(c.Writer, &http.Cookie{
		Name: name, Value: "", Path: "/", MaxAge: -1, HttpOnly: httpOnly,
		Secure: sessionCookieSecure, SameSite: http.SameSiteLaxMode,
	})
}

func randomToken() (string, error) {
	value := make([]byte, 32)
	if _, err := rand.Read(value); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(value), nil
}

func hashToken(token string) []byte {
	sum := sha256.Sum256([]byte(token))
	return sum[:]
}

func loginRateKey(c *gin.Context, username string) string {
	host, _, err := net.SplitHostPort(c.Request.RemoteAddr)
	if err != nil {
		host = c.ClientIP()
	}
	return host + "\x00" + strings.ToLower(username)
}

func allowLogin(key string, now time.Time) bool {
	rateMu.Lock()
	defer rateMu.Unlock()
	attempt, ok := loginAttempts[key]
	if !ok || now.Sub(attempt.started) >= loginWindow {
		if len(loginAttempts) >= 10000 {
			for existing, entry := range loginAttempts {
				if now.Sub(entry.started) >= loginWindow {
					delete(loginAttempts, existing)
				}
			}
			if len(loginAttempts) >= 10000 {
				return false
			}
		}
		loginAttempts[key] = loginAttempt{started: now}
		return true
	}
	return attempt.count < loginLimit
}

func recordLoginFailure(key string, now time.Time) {
	rateMu.Lock()
	defer rateMu.Unlock()
	attempt := loginAttempts[key]
	if attempt.started.IsZero() || now.Sub(attempt.started) >= loginWindow {
		attempt = loginAttempt{started: now}
	}
	attempt.count++
	loginAttempts[key] = attempt
}

func clearLoginFailures(key string) {
	rateMu.Lock()
	delete(loginAttempts, key)
	rateMu.Unlock()
}

func listEmployees(c *gin.Context) {
	rows, err := db.QueryContext(c.Request.Context(),
		`SELECT id, name, username, email, role FROM users
		 WHERE role = 'employee' AND is_active = TRUE ORDER BY id`)
	if err != nil {
		fail(c, err)
		return
	}
	defer rows.Close()
	employees := []Principal{}
	for rows.Next() {
		var user Principal
		if err := rows.Scan(&user.ID, &user.Name, &user.Username, &user.Email, &user.Role); err != nil {
			fail(c, err)
			return
		}
		employees = append(employees, user)
	}
	if err := rows.Err(); err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"employees": employees})
}

func listNotifications(c *gin.Context) {
	ctx := c.Request.Context()
	principal := currentPrincipal(c)
	_, err := db.ExecContext(ctx,
		`INSERT INTO notifications (
		     recipient_user_id, task_id, type, message, notification_key
		 )
		 SELECT t.assignee_id, t.id,
		        CASE WHEN t.due_date < CURRENT_DATE THEN 'deadline_overdue' ELSE 'deadline_upcoming' END,
		        CASE WHEN t.due_date < CURRENT_DATE THEN 'Task is overdue' ELSE 'Task deadline is approaching' END,
		        'deadline:' || t.id || ':' || t.assignee_id || ':' || t.due_date
		 FROM tasks t
		 WHERE t.assignee_id = $1 AND t.status <> 'done'
		   AND t.due_date IS NOT NULL AND t.due_date <= CURRENT_DATE + 7
		 ON CONFLICT (notification_key) DO UPDATE
		 SET type = EXCLUDED.type,
		     message = EXCLUDED.message,
		     is_read = CASE
		         WHEN notifications.type IS DISTINCT FROM EXCLUDED.type THEN FALSE
		         ELSE notifications.is_read
		     END,
		     created_at = CASE
		         WHEN notifications.type IS DISTINCT FROM EXCLUDED.type THEN NOW()
		         ELSE notifications.created_at
		     END`,
		principal.ID)
	if err != nil {
		fail(c, err)
		return
	}
	var unreadCount int64
	if err := db.QueryRowContext(ctx,
		`SELECT COUNT(*) FROM notifications n
		 JOIN tasks t ON t.id = n.task_id
		 WHERE n.recipient_user_id = $1 AND n.is_read = FALSE
		   AND ($2 <> 'employee' OR t.assignee_id = $1)`,
		principal.ID, principal.Role,
	).Scan(&unreadCount); err != nil {
		fail(c, err)
		return
	}
	rows, err := db.QueryContext(ctx,
		`SELECT n.id, n.task_id, t.project_id, p.name, t.title, n.type, n.message,
		        n.created_at, n.is_read, n.actor_user_id,
		        COALESCE(actor.name, ''), COALESCE(actor.username, ''), t.due_date
		 FROM notifications n
		 JOIN tasks t ON t.id = n.task_id
		 JOIN projects p ON p.id = t.project_id
		 LEFT JOIN users actor ON actor.id = n.actor_user_id
		 WHERE n.recipient_user_id = $1
		   AND ($2 <> 'employee' OR t.assignee_id = $1)
		 ORDER BY n.created_at DESC, n.id DESC
		 LIMIT 100`,
		principal.ID, principal.Role)
	if err != nil {
		fail(c, err)
		return
	}
	defer rows.Close()
	notifications := []gin.H{}
	for rows.Next() {
		var id, taskID, projectID int64
		var title, projectName, kind, message, actorName, actorUsername string
		var created time.Time
		var isRead bool
		var actorID sql.NullInt64
		var dueDate sql.NullTime
		if err := rows.Scan(&id, &taskID, &projectID, &projectName, &title, &kind, &message,
			&created, &isRead, &actorID, &actorName, &actorUsername, &dueDate); err != nil {
			fail(c, err)
			return
		}
		apiType := kind
		if kind == "deadline_upcoming" {
			apiType = "upcoming"
		} else if kind == "deadline_overdue" {
			apiType = "overdue"
		}
		item := gin.H{
			"id": id, "task_id": taskID, "project_id": projectID, "project_name": projectName,
			"title": title, "type": apiType, "message": message,
			"created_at": created.Format(time.RFC3339Nano), "is_read": isRead,
		}
		if actorID.Valid {
			item["actor_id"] = actorID.Int64
			item["actor_name"] = actorName
			item["actor_username"] = actorUsername
		}
		if dueDate.Valid {
			item["due_date"] = dueDate.Time.Format("2006-01-02")
		}
		notifications = append(notifications, item)
	}
	if err := rows.Err(); err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"notifications": notifications, "unread_count": unreadCount})
}

func updateNotificationReadState(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id < 1 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid notification id"})
		return
	}
	var body struct {
		IsRead *bool `json:"is_read"`
	}
	if err := c.ShouldBindJSON(&body); err != nil || body.IsRead == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "is_read must be a boolean"})
		return
	}
	principal := currentPrincipal(c)
	var notificationID int64
	var isRead bool
	err = db.QueryRowContext(c.Request.Context(),
		`UPDATE notifications n
		 SET is_read = $1
		 FROM tasks t
		 WHERE n.task_id = t.id AND n.id = $2 AND n.recipient_user_id = $3
		   AND ($4 <> 'employee' OR t.assignee_id = $3)
		 RETURNING n.id, n.is_read`,
		*body.IsRead, id, principal.ID, principal.Role,
	).Scan(&notificationID, &isRead)
	if err == sql.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{"error": "notification not found"})
		return
	}
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"id": notificationID, "is_read": isRead})
}

func markAllNotificationsRead(c *gin.Context) {
	principal := currentPrincipal(c)
	result, err := db.ExecContext(c.Request.Context(),
		`UPDATE notifications n SET is_read = TRUE
		 FROM tasks t
		 WHERE n.task_id = t.id AND n.recipient_user_id = $1 AND n.is_read = FALSE
		   AND ($2 <> 'employee' OR t.assignee_id = $1)`,
		principal.ID, principal.Role,
	)
	if err != nil {
		fail(c, err)
		return
	}
	count, err := result.RowsAffected()
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"updated": count})
}

func createActivityNotification(ctx context.Context, tx *sql.Tx, recipientID, actorID, taskID int, kind, message string) error {
	keyBytes := make([]byte, 16)
	if _, err := rand.Read(keyBytes); err != nil {
		return err
	}
	_, err := tx.ExecContext(ctx,
		`INSERT INTO notifications
		     (recipient_user_id, actor_user_id, task_id, type, message, notification_key)
		 VALUES ($1, $2, $3, $4, $5, $6)
		 ON CONFLICT (notification_key) DO NOTHING`,
		recipientID, actorID, taskID, kind, message, fmt.Sprintf("activity:%x", keyBytes))
	return err
}

func normalizeTaskPatch(field string, value interface{}) (interface{}, error) {
	if value == nil && (field == "description" || field == "due_date" || field == "assignee_id") {
		return nil, nil
	}
	switch field {
	case "title", "description":
		text, ok := value.(string)
		if !ok || (field == "title" && strings.TrimSpace(text) == "") {
			return nil, fmt.Errorf("%s must be a non-empty string", field)
		}
		return text, nil
	case "status":
		text, ok := value.(string)
		if !ok || !validStatus(text) {
			return nil, errors.New("invalid status")
		}
		return text, nil
	case "priority":
		text, ok := value.(string)
		if !ok || (text != "low" && text != "medium" && text != "high") {
			return nil, errors.New("invalid priority")
		}
		return text, nil
	case "due_date":
		text, ok := value.(string)
		if !ok {
			return nil, errors.New("due_date must be YYYY-MM-DD or null")
		}
		if _, err := time.Parse("2006-01-02", text); err != nil {
			return nil, errors.New("due_date must be YYYY-MM-DD or null")
		}
		return text, nil
	case "assignee_id":
		number, ok := value.(json.Number)
		if !ok {
			return nil, errors.New("assignee_id must be a positive integer or null")
		}
		id, err := strconv.Atoi(number.String())
		if err != nil || id < 1 {
			return nil, errors.New("assignee_id must be a positive integer or null")
		}
		return id, nil
	default:
		return nil, errors.New("unsupported task field")
	}
}

func isActiveEmployee(ctx context.Context, id int) (bool, error) {
	var active bool
	err := db.QueryRowContext(ctx,
		`SELECT EXISTS (SELECT 1 FROM users WHERE id = $1 AND role = 'employee' AND is_active = TRUE)`,
		id,
	).Scan(&active)
	return active, err
}

func validStatus(status string) bool {
	return status == "todo" || status == "in_progress" || status == "blocked" || status == "done"
}
