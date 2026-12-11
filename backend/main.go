package main

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"sort"
	"strconv"
	"time"

	"github.com/XSAM/otelsql"
	"github.com/gin-gonic/gin"
	_ "github.com/lib/pq"
	"go.opentelemetry.io/contrib/instrumentation/github.com/gin-gonic/gin/otelgin"
	semconv "go.opentelemetry.io/otel/semconv/v1.26.0"
	"go.opentelemetry.io/otel/trace"
)

var db *sql.DB

// Task mirrors the JSON shape the React UI expects.
type Task struct {
	ID          int     `json:"id"`
	Title       string  `json:"title"`
	Description string  `json:"description"`
	ProjectID   int     `json:"project_id"`
	AssigneeID  *int    `json:"assignee_id"`
	Status      string  `json:"status"`
	Priority    string  `json:"priority"`
	DueDate     *string `json:"due_date"`
	CreatedAt   string  `json:"created_at"`
	UpdatedAt   string  `json:"updated_at"`
}

type Project struct {
	ID          int    `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
	OwnerID     *int   `json:"owner_id"`
	CreatedAt   string `json:"created_at"`
}

func main() {
	if len(os.Args) > 1 && os.Args[1] == "provision-users" {
		if err := provisionUsers(os.Stdout); err != nil {
			log.Fatal(err)
		}
		return
	}

	// Start tracing before anything else, so the DB connection and every
	// request that follows are covered. See tracing.go.
	shutdownTracing := initTracing(context.Background())
	defer shutdownTracing()

	dsn := env("POSTGRES_URL", "postgres://devboard:devboard@localhost:5432/devboard?sslmode=disable")

	var err error
	// otelsql.Open instead of sql.Open: it wraps the driver so every query
	// becomes a child span carrying the SQL statement. This is how "the API is
	// slow" turns into "this one SELECT is slow" without adding a single line
	// of timing code to any handler.
	db, err = otelsql.Open("postgres", dsn,
		otelsql.WithAttributes(semconv.DBSystemPostgreSQL),
	)
	if err != nil {
		log.Fatalf("[backend] FATAL open db: %v", err)
	}
	db.SetMaxOpenConns(10)

	// Wait for Postgres to accept connections (compose start ordering).
	for i := 0; i < 30; i++ {
		if err = db.Ping(); err == nil {
			break
		}
		log.Printf("[backend] waiting for postgres (%d)…", i+1)
		time.Sleep(2 * time.Second)
	}
	if err != nil {
		log.Fatalf("[backend] FATAL ping db: %v", err)
	}
	log.Println("[backend] connected to postgres")

	if err := loadAuthConfig(); err != nil {
		log.Fatalf("[backend] FATAL auth configuration: %v", err)
	}

	r := gin.Default()

	// Reads the incoming traceparent header, starts a server span as its
	// child, and puts that span in c.Request.Context(). Everything downstream
	// — including the otelsql spans above — hangs off it, which is why the
	// handlers below pass c.Request.Context() into every query.
	r.Use(otelgin.Middleware("devboard-backend"))

	registerRoutes(r)

	port := env("PORT", "8080")
	log.Printf("[backend] listening on :%s", port)
	if err := r.Run(":" + port); err != nil {
		log.Fatalf("[backend] FATAL: %v", err)
	}
}

func registerRoutes(r *gin.Engine) {
	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"status": "ok", "service": "backend"})
	})

	r.POST("/auth/login", requireSameOrigin, login)
	r.POST("/auth/logout", authenticate, requireCSRF, logout)
	r.GET("/auth/me", authenticate, currentUser)
	r.GET("/profile", authenticate, currentUser)
	r.GET("/auth/verify", authenticate, verifyAuthentication)

	r.GET("/projects", authenticate, listProjects)
	r.POST("/projects", authenticate, requireRole("admin"), requireCSRF, createProject)
	r.GET("/tasks", authenticate, listTasks)
	r.POST("/tasks", authenticate, requireRole("admin"), requireCSRF, createTask)
	r.PATCH("/tasks/:id", authenticate, requireCSRF, updateTask)
	r.GET("/search", authenticate, searchTasks)
	r.GET("/employees", authenticate, requireRole("admin"), listEmployees)
	r.GET("/notifications", authenticate, listNotifications)
	r.PATCH("/notifications/:id", authenticate, requireCSRF, updateNotificationReadState)
	r.POST("/notifications/read-all", authenticate, requireCSRF, markAllNotificationsRead)
}

func listProjects(c *gin.Context) {
	query := `SELECT id, name, COALESCE(description,''), owner_id, created_at
		FROM projects ORDER BY id`
	args := []interface{}{}
	if currentPrincipal(c).Role == "employee" {
		query = `SELECT p.id, p.name, COALESCE(p.description,''), p.owner_id, p.created_at
			FROM projects p
			WHERE EXISTS (SELECT 1 FROM tasks t WHERE t.project_id = p.id AND t.assignee_id = $1)
			ORDER BY p.id`
		args = append(args, currentPrincipal(c).ID)
	}
	rows, err := db.QueryContext(c.Request.Context(), query, args...)
	if err != nil {
		fail(c, err)
		return
	}
	defer rows.Close()

	projects := []Project{}
	for rows.Next() {
		var p Project
		var created time.Time
		if err := rows.Scan(&p.ID, &p.Name, &p.Description, &p.OwnerID, &created); err != nil {
			fail(c, err)
			return
		}
		p.CreatedAt = created.Format(time.RFC3339)
		projects = append(projects, p)
	}
	c.JSON(http.StatusOK, gin.H{"projects": projects})
}

func createProject(c *gin.Context) {
	var body struct {
		Name        string `json:"name"`
		Description string `json:"description"`
		OwnerID     *int   `json:"owner_id"`
	}
	if err := c.ShouldBindJSON(&body); err != nil || body.Name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "name is required"})
		return
	}
	var p Project
	var created time.Time
	err := db.QueryRowContext(c.Request.Context(),
		`INSERT INTO projects (name, description, owner_id)
		 VALUES ($1, $2, $3)
		 RETURNING id, name, COALESCE(description,''), owner_id, created_at`,
		body.Name, body.Description, body.OwnerID,
	).Scan(&p.ID, &p.Name, &p.Description, &p.OwnerID, &created)
	if err != nil {
		fail(c, err)
		return
	}
	p.CreatedAt = created.Format(time.RFC3339)
	c.JSON(http.StatusCreated, p)
}

func listTasks(c *gin.Context) {
	projectIDValue := c.Query("project_id")
	principal := currentPrincipal(c)
	if projectIDValue == "" && principal.Role != "admin" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "project_id is required"})
		return
	}
	query := taskSelect
	args := []interface{}{}
	if projectIDValue != "" {
		projectID, err := strconv.Atoi(projectIDValue)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid project_id"})
			return
		}
		query += ` WHERE project_id = $1`
		args = append(args, projectID)
	}
	if principal.Role == "employee" {
		query += ` AND assignee_id = $2`
		args = append(args, principal.ID)
	}
	query += ` ORDER BY id`
	rows, err := db.QueryContext(c.Request.Context(), query, args...)
	if err != nil {
		fail(c, err)
		return
	}
	defer rows.Close()

	tasks, err := scanTasks(rows)
	if err != nil {
		fail(c, err)
		return
	}
	// `source` mirrors the cache/database teaching badge in the UI. There is no
	// cache layer on this branch, so it always reports "database".
	c.JSON(http.StatusOK, gin.H{"tasks": tasks, "source": "database"})
}

func createTask(c *gin.Context) {
	var body struct {
		Title       string  `json:"title"`
		Description string  `json:"description"`
		ProjectID   int     `json:"project_id"`
		AssigneeID  *int    `json:"assignee_id"`
		DueDate     *string `json:"due_date"`
		Status      string  `json:"status"`
		Priority    string  `json:"priority"`
	}
	if err := c.ShouldBindJSON(&body); err != nil || body.Title == "" || body.ProjectID == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "title and project_id are required"})
		return
	}
	if body.Status == "" {
		body.Status = "todo"
	}
	if body.Priority == "" {
		body.Priority = "medium"
	}
	if !validStatus(body.Status) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid status"})
		return
	}
	if body.Priority != "low" && body.Priority != "medium" && body.Priority != "high" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid priority"})
		return
	}
	if body.DueDate != nil {
		if _, err := time.Parse("2006-01-02", *body.DueDate); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "due_date must be YYYY-MM-DD"})
			return
		}
	}
	ctx := c.Request.Context()
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		fail(c, err)
		return
	}
	defer tx.Rollback()
	if body.AssigneeID != nil {
		var active bool
		if err := tx.QueryRowContext(ctx,
			`SELECT EXISTS (SELECT 1 FROM users WHERE id = $1 AND role = 'employee' AND is_active = TRUE)`,
			*body.AssigneeID,
		).Scan(&active); err != nil {
			fail(c, err)
			return
		}
		if !active {
			c.JSON(http.StatusBadRequest, gin.H{"error": "assignee_id must identify an active employee"})
			return
		}
	}
	task, err := scanTask(tx.QueryRowContext(ctx,
		`INSERT INTO tasks (title, description, project_id, assignee_id, due_date, status, priority)
		 VALUES ($1, $2, $3, $4, $5, $6, $7)`+taskReturning,
		body.Title, body.Description, body.ProjectID, body.AssigneeID, body.DueDate, body.Status, body.Priority,
	))
	if err != nil {
		fail(c, err)
		return
	}
	principal := currentPrincipal(c)
	if body.AssigneeID != nil {
		if err := createActivityNotification(ctx, tx, *body.AssigneeID, principal.ID, task.ID,
			"task_assigned", fmt.Sprintf("%s assigned you a task", principal.Name)); err != nil {
			fail(c, err)
			return
		}
	}
	if err := tx.Commit(); err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusCreated, task)
}

func updateTask(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid id"})
		return
	}
	var patch map[string]json.RawMessage
	if err := c.ShouldBindJSON(&patch); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid body"})
		return
	}

	principal := currentPrincipal(c)
	allowed := map[string]bool{"status": true}
	if principal.Role == "admin" {
		allowed = map[string]bool{
			"title": true, "description": true, "status": true, "priority": true,
			"due_date": true, "assignee_id": true,
		}
	}
	values := make(map[string]interface{}, len(patch))
	keys := make([]string, 0, len(patch))
	for key := range patch {
		keys = append(keys, key)
	}
	sort.Strings(keys)
	for _, k := range keys {
		raw := patch[k]
		if !allowed[k] {
			if principal.Role == "employee" {
				c.JSON(http.StatusForbidden, gin.H{"error": "employees may only update task status"})
				return
			}
			continue
		}
		var value interface{}
		decoder := json.NewDecoder(bytes.NewReader(raw))
		decoder.UseNumber()
		if err := decoder.Decode(&value); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "invalid field value"})
			return
		}
		value, err = normalizeTaskPatch(k, value)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		values[k] = value
	}
	if len(values) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "no updatable fields"})
		return
	}

	ctx := c.Request.Context()
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		fail(c, err)
		return
	}
	defer tx.Rollback()
	selectQuery := taskSelect + ` WHERE id = $1`
	selectArgs := []interface{}{id}
	if principal.Role == "employee" {
		selectQuery += ` AND assignee_id = $2`
		selectArgs = append(selectArgs, principal.ID)
	}
	before, err := scanTask(tx.QueryRowContext(ctx, selectQuery+` FOR UPDATE`, selectArgs...))
	if err == sql.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{"error": "task not found"})
		return
	}
	if err != nil {
		fail(c, err)
		return
	}
	if assigneeID, ok := values["assignee_id"]; ok && assigneeID != nil {
		var active bool
		if err := tx.QueryRowContext(ctx,
			`SELECT EXISTS (SELECT 1 FROM users WHERE id = $1 AND role = 'employee' AND is_active = TRUE)`,
			assigneeID,
		).Scan(&active); err != nil {
			fail(c, err)
			return
		}
		if !active {
			c.JSON(http.StatusBadRequest, gin.H{"error": "assignee_id must identify an active employee"})
			return
		}
	}

	changed := make(map[string]interface{}, len(values))
	for key, value := range values {
		if taskFieldValue(before, key) != value {
			changed[key] = value
		}
	}
	if len(changed) == 0 {
		if err := tx.Commit(); err != nil {
			fail(c, err)
			return
		}
		c.JSON(http.StatusOK, before)
		return
	}

	keys = keys[:0]
	for key := range changed {
		keys = append(keys, key)
	}
	sort.Strings(keys)
	sets := make([]string, 0, len(keys))
	args := make([]interface{}, 0, len(keys)+2)
	for _, key := range keys {
		args = append(args, changed[key])
		sets = append(sets, key+"=$"+strconv.Itoa(len(args)))
	}
	args = append(args, id)
	query := "UPDATE tasks SET " + join(sets, ", ") + " WHERE id=$" + strconv.Itoa(len(args))
	if principal.Role == "employee" {
		args = append(args, principal.ID)
		query += " AND assignee_id=$" + strconv.Itoa(len(args))
	}
	task, err := scanTask(tx.QueryRowContext(ctx, query+taskReturning, args...))
	if err == sql.ErrNoRows {
		c.JSON(http.StatusNotFound, gin.H{"error": "task not found"})
		return
	}
	if err != nil {
		fail(c, err)
		return
	}
	if err := recordTaskNotifications(ctx, tx, principal, before, task); err != nil {
		fail(c, err)
		return
	}
	if err := tx.Commit(); err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, task)
}

func taskFieldValue(task Task, field string) interface{} {
	switch field {
	case "title":
		return task.Title
	case "description":
		return task.Description
	case "status":
		return task.Status
	case "priority":
		return task.Priority
	case "due_date":
		if task.DueDate == nil {
			return nil
		}
		return *task.DueDate
	case "assignee_id":
		if task.AssigneeID == nil {
			return nil
		}
		return *task.AssigneeID
	default:
		return nil
	}
}

func recordTaskNotifications(ctx context.Context, tx *sql.Tx, actor Principal, before, after Task) error {
	assigneeChanged := taskFieldValue(before, "assignee_id") != taskFieldValue(after, "assignee_id")
	deadlineChanged := taskFieldValue(before, "due_date") != taskFieldValue(after, "due_date")
	statusChanged := before.Status != after.Status

	if assigneeChanged || deadlineChanged || (statusChanged && after.Status == "done") {
		if _, err := tx.ExecContext(ctx,
			`DELETE FROM notifications
			 WHERE task_id = $1 AND type IN ('deadline_upcoming', 'deadline_overdue')`,
			after.ID,
		); err != nil {
			return err
		}
	}
	if assigneeChanged && before.AssigneeID != nil {
		if _, err := tx.ExecContext(ctx,
			`DELETE FROM notifications WHERE task_id = $1 AND recipient_user_id = $2`,
			after.ID, *before.AssigneeID,
		); err != nil {
			return err
		}
	}

	if actor.Role == "employee" && statusChanged {
		kind := "task_status"
		if after.Status == "blocked" {
			kind = "task_blocked"
		}
		rows, err := tx.QueryContext(ctx,
			`SELECT id FROM users WHERE role = 'admin' AND is_active = TRUE ORDER BY id`)
		if err != nil {
			return err
		}
		recipientIDs := []int{}
		for rows.Next() {
			var recipientID int
			if err := rows.Scan(&recipientID); err != nil {
				rows.Close()
				return err
			}
			recipientIDs = append(recipientIDs, recipientID)
		}
		if err := rows.Err(); err != nil {
			rows.Close()
			return err
		}
		if err := rows.Close(); err != nil {
			return err
		}
		for _, recipientID := range recipientIDs {
			message := fmt.Sprintf("%s changed the task status to %s", actor.Name, statusLabel(after.Status))
			if after.Status == "blocked" {
				message = fmt.Sprintf("%s marked the task as blocked", actor.Name)
			}
			if err := createActivityNotification(ctx, tx, recipientID, actor.ID, after.ID, kind, message); err != nil {
				return err
			}
		}
		return nil
	}

	if actor.Role != "admin" || after.AssigneeID == nil {
		return nil
	}
	if assigneeChanged {
		action := "assigned"
		if before.AssigneeID != nil {
			action = "reassigned"
		}
		message := fmt.Sprintf("%s %s a task to you", actor.Name, action)
		return createActivityNotification(ctx, tx, *after.AssigneeID, actor.ID, after.ID, "task_assigned", message)
	}
	detailsChanged := statusChanged || before.Title != after.Title || before.Description != after.Description ||
		before.Priority != after.Priority || deadlineChanged
	if !detailsChanged {
		return nil
	}
	kind := "task_updated"
	message := fmt.Sprintf("%s updated a task assigned to you", actor.Name)
	if statusChanged && after.Status == "blocked" {
		kind = "task_blocked"
		message = fmt.Sprintf("%s marked your task as blocked", actor.Name)
	}
	return createActivityNotification(ctx, tx, *after.AssigneeID, actor.ID, after.ID, kind, message)
}

func statusLabel(status string) string {
	switch status {
	case "todo":
		return "to do"
	case "in_progress":
		return "in progress"
	case "blocked":
		return "blocked"
	case "done":
		return "done"
	default:
		return status
	}
}

func searchTasks(c *gin.Context) {
	q := c.Query("q")
	projectID, err := strconv.Atoi(c.Query("project_id"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "project_id is required"})
		return
	}
	query := taskSelect + ` WHERE project_id = $1 AND title ILIKE '%' || $2 || '%' ORDER BY id`
	args := []interface{}{projectID, q}
	if currentPrincipal(c).Role == "employee" {
		query = taskSelect + ` WHERE project_id = $1 AND title ILIKE '%' || $2 || '%'
			AND assignee_id = $3 ORDER BY id`
		args = append(args, currentPrincipal(c).ID)
	}
	rows, err := db.QueryContext(c.Request.Context(), query, args...)
	if err != nil {
		fail(c, err)
		return
	}
	defer rows.Close()

	tasks, err := scanTasks(rows)
	if err != nil {
		fail(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"results": tasks})
}

// --- shared SQL + scanning helpers ---

const taskSelect = `SELECT id, title, COALESCE(description,''), project_id, assignee_id,
	status, priority, due_date, created_at, updated_at FROM tasks`

const taskReturning = ` RETURNING id, title, COALESCE(description,''), project_id, assignee_id,
	status, priority, due_date, created_at, updated_at`

type scannable interface {
	Scan(dest ...interface{}) error
}

func scanTask(s scannable) (Task, error) {
	var t Task
	var due sql.NullTime
	var created, updated time.Time
	err := s.Scan(&t.ID, &t.Title, &t.Description, &t.ProjectID, &t.AssigneeID,
		&t.Status, &t.Priority, &due, &created, &updated)
	if err != nil {
		return t, err
	}
	if due.Valid {
		s := due.Time.Format("2006-01-02")
		t.DueDate = &s
	}
	t.CreatedAt = created.Format(time.RFC3339Nano)
	t.UpdatedAt = updated.Format(time.RFC3339Nano)
	return t, nil
}

func scanTasks(rows *sql.Rows) ([]Task, error) {
	tasks := []Task{}
	for rows.Next() {
		t, err := scanTask(rows)
		if err != nil {
			return nil, err
		}
		tasks = append(tasks, t)
	}
	return tasks, rows.Err()
}

func join(parts []string, sep string) string {
	out := ""
	for i, p := range parts {
		if i > 0 {
			out += sep
		}
		out += p
	}
	return out
}

func fail(c *gin.Context, err error) {
	// Stamp the trace ID onto the error log. This one string is what turns
	// "an error happened somewhere" into "click here to see the exact request,
	// with every span and every SQL statement that led to it" — Grafana's Loki
	// datasource regexes trace_id=... out of the line and offers a link
	// straight into Tempo (see gitops/observability/grafana-values.yaml).
	//
	// Note ai-service gets this for free: it ships logs over OTLP, so the
	// trace ID travels as a structured field and needs no regex. Doing it by
	// hand here is the honest cost of a language with no auto-instrumentation.
	sc := trace.SpanFromContext(c.Request.Context()).SpanContext()
	log.Printf("[backend] ERROR trace_id=%s: %v", sc.TraceID(), err)
	c.JSON(http.StatusInternalServerError, gin.H{"error": "internal error"})
}

func env(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
