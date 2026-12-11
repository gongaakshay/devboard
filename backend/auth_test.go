package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"database/sql"
	"database/sql/driver"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

type testSQLDriver struct {
	query func(string, []driver.NamedValue) ([][]driver.Value, error)
	exec  func(string, []driver.NamedValue) error
}

type testSQLConn struct{ driver *testSQLDriver }

type testSQLRows struct {
	columns []string
	values  [][]driver.Value
	next    int
}

var testDriverID uint64

func (d *testSQLDriver) Open(string) (driver.Conn, error) {
	return &testSQLConn{driver: d}, nil
}

func (c *testSQLConn) Prepare(string) (driver.Stmt, error) {
	return nil, errors.New("prepared statements are not supported by test driver")
}

func (c *testSQLConn) Close() error { return nil }

func (c *testSQLConn) Begin() (driver.Tx, error) {
	return &testSQLTx{}, nil
}

func (c *testSQLConn) BeginTx(context.Context, driver.TxOptions) (driver.Tx, error) {
	return &testSQLTx{}, nil
}

type testSQLTx struct{}

func (*testSQLTx) Commit() error   { return nil }
func (*testSQLTx) Rollback() error { return nil }

func (c *testSQLConn) QueryContext(_ context.Context, query string, args []driver.NamedValue) (driver.Rows, error) {
	values, err := c.driver.query(query, args)
	if err != nil {
		return nil, err
	}
	columnCount := 0
	if len(values) > 0 {
		columnCount = len(values[0])
	}
	columns := make([]string, columnCount)
	for i := range columns {
		columns[i] = fmt.Sprintf("column_%d", i)
	}
	return &testSQLRows{columns: columns, values: values}, nil
}

func (c *testSQLConn) ExecContext(_ context.Context, query string, args []driver.NamedValue) (driver.Result, error) {
	if c.driver.exec != nil {
		if err := c.driver.exec(query, args); err != nil {
			return nil, err
		}
	}
	return driver.RowsAffected(1), nil
}

func (r *testSQLRows) Columns() []string { return r.columns }
func (r *testSQLRows) Close() error      { return nil }

func (r *testSQLRows) Next(dest []driver.Value) error {
	if r.next >= len(r.values) {
		return io.EOF
	}
	copy(dest, r.values[r.next])
	r.next++
	return nil
}

func setupAuthTest(t *testing.T, sqlDriver *testSQLDriver) *gin.Engine {
	t.Helper()
	name := fmt.Sprintf("devboard-test-%d", atomic.AddUint64(&testDriverID, 1))
	sql.Register(name, sqlDriver)
	testDB, err := sql.Open(name, "")
	if err != nil {
		t.Fatal(err)
	}
	testDB.SetMaxOpenConns(1)
	oldDB, oldTTL, oldSecure, oldOrigins := db, sessionTTL, sessionCookieSecure, allowedOrigins
	oldAttempts := loginAttempts
	db = testDB
	sessionTTL = time.Hour
	sessionCookieSecure = false
	allowedOrigins = map[string]struct{}{}
	loginAttempts = map[string]loginAttempt{}
	t.Cleanup(func() {
		_ = testDB.Close()
		db, sessionTTL, sessionCookieSecure, allowedOrigins = oldDB, oldTTL, oldSecure, oldOrigins
		loginAttempts = oldAttempts
	})
	gin.SetMode(gin.TestMode)
	router := gin.New()
	registerRoutes(router)
	return router
}

func requestWithSession(router http.Handler, method, path, body string) *httptest.ResponseRecorder {
	request := httptest.NewRequest(method, path, strings.NewReader(body))
	request.Host = "devboard.example"
	request.AddCookie(&http.Cookie{Name: sessionCookieName, Value: "test-session"})
	request.AddCookie(&http.Cookie{Name: csrfCookieName, Value: "csrf-value"})
	request.Header.Set("Origin", "http://devboard.example")
	if method != http.MethodGet {
		request.Header.Set("X-CSRF-Token", "csrf-value")
	}
	if body != "" {
		request.Header.Set("Content-Type", "application/json")
	}
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	return response
}

func TestValidLoginStoresOnlySessionHash(t *testing.T) {
	passwordHash, err := bcrypt.GenerateFromPassword([]byte("correct-password"), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}
	var storedHash []byte
	var storedCreatedAt, storedExpiresAt time.Time
	driver := &testSQLDriver{
		query: func(query string, _ []driver.NamedValue) ([][]driver.Value, error) {
			if !strings.Contains(query, "FROM users WHERE username") {
				t.Fatalf("unexpected query: %s", query)
			}
			return [][]driver.Value{{int64(1), "Mahesh", "mahesh", "mahesh@devboard.local", string(passwordHash), "admin", true}}, nil
		},
		exec: func(query string, args []driver.NamedValue) error {
			if !strings.Contains(query, "INSERT INTO sessions") {
				t.Fatalf("unexpected exec: %s", query)
			}
			if !strings.Contains(query, "(user_id, token_hash, created_at, expires_at)") {
				t.Fatalf("session insert uses unexpected columns: %s", query)
			}
			tokenHash, ok := args[1].Value.([]byte)
			if !ok {
				t.Fatalf("token_hash argument type = %T, want []byte", args[1].Value)
			}
			if len(tokenHash) != sha256.Size {
				t.Fatalf("token_hash length = %d, want %d", len(tokenHash), sha256.Size)
			}
			storedHash = append([]byte(nil), tokenHash...)
			storedCreatedAt = args[2].Value.(time.Time)
			storedExpiresAt = args[3].Value.(time.Time)
			return nil
		},
	}
	router := setupAuthTest(t, driver)
	sessionCookieSecure = true
	request := httptest.NewRequest(http.MethodPost, "/auth/login", strings.NewReader(
		`{"username":"mahesh","password":"correct-password"}`,
	))
	request.Host = "devboard.example"
	request.Header.Set("Origin", "https://devboard.example")
	request.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)

	if response.Code != http.StatusOK {
		t.Fatalf("login status = %d, want %d: %s", response.Code, http.StatusOK, response.Body)
	}
	var payload map[string]interface{}
	if err := json.Unmarshal(response.Body.Bytes(), &payload); err != nil {
		t.Fatal(err)
	}
	user, ok := payload["user"].(map[string]interface{})
	if !ok || user["email"] != "mahesh@devboard.local" {
		t.Fatal("login response does not return the authenticated account email")
	}
	if strings.Contains(response.Body.String(), string(passwordHash)) || payload["csrf_token"] == nil {
		t.Fatal("login response exposed password hash or omitted CSRF token")
	}
	var sessionCookie *http.Cookie
	for _, cookie := range response.Result().Cookies() {
		if cookie.Name == sessionCookieName {
			sessionCookie = cookie
		}
	}
	if sessionCookie == nil || !sessionCookie.HttpOnly || !sessionCookie.Secure ||
		sessionCookie.SameSite != http.SameSiteLaxMode {
		t.Fatal("login did not set the expected HttpOnly SameSite session cookie")
	}
	sum := sha256.Sum256([]byte(sessionCookie.Value))
	if !bytes.Equal(storedHash, sum[:]) {
		t.Fatal("stored session token hash is not the raw 32-byte SHA-256 digest")
	}
	if !storedExpiresAt.After(storedCreatedAt) {
		t.Fatal("stored session expiry must be later than created_at")
	}
	if strings.Contains(response.Body.String(), sessionCookie.Value) {
		t.Fatal("login response body exposed the session token")
	}
}

func TestInvalidLoginRejected(t *testing.T) {
	passwordHash, err := bcrypt.GenerateFromPassword([]byte("correct-password"), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}
	driver := &testSQLDriver{
		query: func(string, []driver.NamedValue) ([][]driver.Value, error) {
			return [][]driver.Value{{int64(1), "Mahesh", "mahesh", "mahesh@devboard.local", string(passwordHash), "admin", true}}, nil
		},
		exec: func(string, []driver.NamedValue) error {
			t.Fatal("invalid login must not create a session")
			return nil
		},
	}
	router := setupAuthTest(t, driver)
	request := httptest.NewRequest(http.MethodPost, "/auth/login", strings.NewReader(
		`{"username":"mahesh","password":"wrong-password"}`,
	))
	request.Host = "devboard.example"
	request.Header.Set("Origin", "http://devboard.example")
	request.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	if response.Code != http.StatusUnauthorized {
		t.Fatalf("invalid login status = %d, want %d", response.Code, http.StatusUnauthorized)
	}
}

func TestUnauthenticatedTaskAccessRejected(t *testing.T) {
	router := setupAuthTest(t, &testSQLDriver{
		query: func(string, []driver.NamedValue) ([][]driver.Value, error) {
			t.Fatal("unauthenticated request must not query the database")
			return nil, nil
		},
	})
	response := httptest.NewRecorder()
	router.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "/tasks?project_id=1", nil))
	if response.Code != http.StatusUnauthorized {
		t.Fatalf("unauthenticated status = %d, want %d", response.Code, http.StatusUnauthorized)
	}
}

func TestLogoutInvalidatesSession(t *testing.T) {
	validSession := true
	driver := &testSQLDriver{
		query: func(query string, args []driver.NamedValue) ([][]driver.Value, error) {
			if !strings.Contains(query, "FROM sessions s JOIN users") {
				t.Fatalf("unexpected query: %s", query)
			}
			if strings.Contains(query, "s.id") || !strings.Contains(query, "s.token_hash = $1") {
				t.Fatalf("session lookup does not match schema: %s", query)
			}
			tokenHash, ok := args[0].Value.([]byte)
			if !ok || !bytes.Equal(tokenHash, hashToken("test-session")) {
				t.Fatalf("session lookup token_hash is not raw BYTEA: %T %v", args[0].Value, args[0].Value)
			}
			if !validSession {
				return nil, nil
			}
			return [][]driver.Value{{int64(2), "Akshay", "akshay", "akshay@devboard.local", "employee"}}, nil
		},
		exec: func(query string, args []driver.NamedValue) error {
			if !strings.Contains(query, "DELETE FROM sessions WHERE token_hash = $1") {
				t.Fatalf("unexpected exec: %s", query)
			}
			tokenHash, ok := args[0].Value.([]byte)
			if !ok || !bytes.Equal(tokenHash, hashToken("test-session")) {
				t.Fatalf("session invalidation token_hash is not raw BYTEA: %T %v", args[0].Value, args[0].Value)
			}
			validSession = false
			return nil
		},
	}
	router := setupAuthTest(t, driver)
	logoutResponse := requestWithSession(router, http.MethodPost, "/auth/logout", "")
	if logoutResponse.Code != http.StatusNoContent {
		t.Fatalf("logout status = %d, want %d", logoutResponse.Code, http.StatusNoContent)
	}
	request := httptest.NewRequest(http.MethodGet, "/auth/me", nil)
	request.AddCookie(&http.Cookie{Name: sessionCookieName, Value: "test-session"})
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	if response.Code != http.StatusUnauthorized {
		t.Fatalf("after logout status = %d, want %d", response.Code, http.StatusUnauthorized)
	}
}

func TestAdminCanCreateProjectButEmployeeCannot(t *testing.T) {
	role := "admin"
	driver := &testSQLDriver{
		query: func(query string, _ []driver.NamedValue) ([][]driver.Value, error) {
			if strings.Contains(query, "FROM sessions s JOIN users") {
				return [][]driver.Value{{int64(1), "Mahesh", "mahesh", "mahesh@devboard.local", role}}, nil
			}
			if strings.Contains(query, "INSERT INTO projects") {
				return [][]driver.Value{{int64(7), "New project", "", nil, time.Now()}}, nil
			}
			t.Fatalf("unexpected query: %s", query)
			return nil, nil
		},
	}
	router := setupAuthTest(t, driver)
	adminResponse := requestWithSession(router, http.MethodPost, "/projects", `{"name":"New project"}`)
	if adminResponse.Code != http.StatusCreated {
		t.Fatalf("admin create status = %d, want %d: %s", adminResponse.Code, http.StatusCreated, adminResponse.Body)
	}
	role = "employee"
	employeeResponse := requestWithSession(router, http.MethodPost, "/projects", `{"name":"Forbidden"}`)
	if employeeResponse.Code != http.StatusForbidden {
		t.Fatalf("employee create status = %d, want %d", employeeResponse.Code, http.StatusForbidden)
	}
}

func TestMutationRequiresCSRFToken(t *testing.T) {
	router := setupAuthTest(t, &testSQLDriver{
		query: func(query string, _ []driver.NamedValue) ([][]driver.Value, error) {
			if !strings.Contains(query, "FROM sessions s JOIN users") {
				t.Fatalf("unexpected query: %s", query)
			}
			return [][]driver.Value{{int64(1), "Mahesh", "mahesh", "mahesh@devboard.local", "admin"}}, nil
		},
	})
	request := httptest.NewRequest(http.MethodPost, "/projects", strings.NewReader(`{"name":"Blocked"}`))
	request.Host = "devboard.example"
	request.Header.Set("Origin", "http://devboard.example")
	request.Header.Set("Content-Type", "application/json")
	request.AddCookie(&http.Cookie{Name: sessionCookieName, Value: "test-session"})
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	if response.Code != http.StatusForbidden {
		t.Fatalf("mutation without CSRF token status = %d, want %d", response.Code, http.StatusForbidden)
	}
}

func TestEmployeeCanUpdateOnlyOwnedTaskStatus(t *testing.T) {
	now := time.Now().UTC()
	status := "in_progress"
	notificationWrites := 0
	driver := &testSQLDriver{
		query: func(query string, args []driver.NamedValue) ([][]driver.Value, error) {
			if strings.Contains(query, "FROM sessions s JOIN users") {
				return [][]driver.Value{{int64(2), "Akshay", "akshay", "akshay@devboard.local", "employee"}}, nil
			}
			if strings.Contains(query, "FROM tasks WHERE id = $1 AND assignee_id = $2 FOR UPDATE") {
				if args[1].Value != int64(2) {
					t.Fatalf("task read assignee filter = %v, want user id 2", args[1].Value)
				}
				if args[0].Value == int64(99) {
					return nil, nil
				}
				return [][]driver.Value{{
					int64(42), "Assigned task", "", int64(1), int64(2), status, "medium",
					nil, now, now,
				}}, nil
			}
			if strings.Contains(query, "UPDATE tasks SET status=$1 WHERE id=$2 AND assignee_id=$3") {
				if args[2].Value != int64(2) {
					t.Fatalf("task update assignee filter = %v, want user id 2", args[2].Value)
				}
				status = args[0].Value.(string)
				updated := now.Add(time.Second)
				return [][]driver.Value{{
					int64(42), "Assigned task", "", int64(1), int64(2), status, "medium",
					nil, now, updated,
				}}, nil
			}
			if strings.Contains(query, "SELECT id FROM users WHERE role = 'admin'") {
				return [][]driver.Value{{int64(1)}}, nil
			}
			t.Fatalf("unexpected query: %s", query)
			return nil, nil
		},
		exec: func(query string, args []driver.NamedValue) error {
			if strings.Contains(query, "INSERT INTO notifications") {
				notificationWrites++
				if args[0].Value != int64(1) || args[1].Value != int64(2) || args[2].Value != int64(42) {
					t.Fatalf("notification recipient, actor, or task args incorrect: %#v", args)
				}
				if args[3].Value != "task_status" {
					t.Fatalf("notification type = %v, want task_status", args[3].Value)
				}
				return nil
			}
			if strings.Contains(query, "DELETE FROM notifications") {
				return nil
			}
			t.Fatalf("unexpected exec: %s", query)
			return nil
		},
	}
	router := setupAuthTest(t, driver)
	otherTask := requestWithSession(router, http.MethodPatch, "/tasks/99", `{"status":"done"}`)
	if otherTask.Code != http.StatusNotFound {
		t.Fatalf("other employee task status = %d, want %d", otherTask.Code, http.StatusNotFound)
	}
	ownTask := requestWithSession(router, http.MethodPatch, "/tasks/42", `{"status":"done"}`)
	if ownTask.Code != http.StatusOK {
		t.Fatalf("own task update status = %d, want %d: %s", ownTask.Code, http.StatusOK, ownTask.Body)
	}
	unchanged := requestWithSession(router, http.MethodPatch, "/tasks/42", `{"status":"done"}`)
	if unchanged.Code != http.StatusOK {
		t.Fatalf("unchanged task status = %d, want %d: %s", unchanged.Code, http.StatusOK, unchanged.Body)
	}
	if notificationWrites != 1 {
		t.Fatalf("status notification writes = %d, want 1 for the actual status transition", notificationWrites)
	}
}

func TestNotificationsAndReadStateAreRecipientScoped(t *testing.T) {
	now := time.Now().UTC()
	driver := &testSQLDriver{
		query: func(query string, args []driver.NamedValue) ([][]driver.Value, error) {
			if strings.Contains(query, "FROM sessions s JOIN users") {
				return [][]driver.Value{{int64(2), "Akshay", "akshay", "akshay@devboard.local", "employee"}}, nil
			}
			if strings.Contains(query, "SELECT COUNT(*) FROM notifications n") {
				return [][]driver.Value{{int64(1)}}, nil
			}
			if strings.Contains(query, "FROM notifications n") && strings.Contains(query, "LIMIT 100") {
				if !strings.Contains(query, "t.assignee_id = $1") || args[1].Value != "employee" {
					t.Fatalf("employee notification query is not ownership scoped: %s", query)
				}
				return [][]driver.Value{{
					int64(8), int64(42), int64(4), "Platform", "Repair deployment",
					"task_blocked", "Akshay marked the task as blocked", now, false,
					int64(2), "Akshay", "akshay", now,
				}}, nil
			}
			if strings.Contains(query, "UPDATE notifications n") {
				if !strings.Contains(query, "t.assignee_id = $3") ||
					args[2].Value != int64(2) || args[3].Value != "employee" {
					t.Fatalf("notification update is not recipient and ownership scoped: %s", query)
				}
				if args[1].Value == int64(99) {
					return nil, nil
				}
				return [][]driver.Value{{int64(8), true}}, nil
			}
			t.Fatalf("unexpected query: %s", query)
			return nil, nil
		},
		exec: func(query string, args []driver.NamedValue) error {
			if !strings.Contains(query, "INSERT INTO notifications") {
				t.Fatalf("unexpected exec: %s", query)
			}
			if args[0].Value != int64(2) {
				t.Fatalf("deadline reminders recipient = %v, want employee id 2", args[0].Value)
			}
			return nil
		},
	}
	router := setupAuthTest(t, driver)
	list := requestWithSession(router, http.MethodGet, "/notifications", "")
	if list.Code != http.StatusOK {
		t.Fatalf("notification list status = %d, want %d: %s", list.Code, http.StatusOK, list.Body)
	}
	if !strings.Contains(list.Body.String(), `"unread_count":1`) ||
		!strings.Contains(list.Body.String(), `"actor_username":"akshay"`) {
		t.Fatalf("notification response omitted persistent read state or actor details: %s", list.Body)
	}
	read := requestWithSession(router, http.MethodPatch, "/notifications/8", `{"is_read":true}`)
	if read.Code != http.StatusOK {
		t.Fatalf("mark read status = %d, want %d: %s", read.Code, http.StatusOK, read.Body)
	}
	otherRecipient := requestWithSession(router, http.MethodPatch, "/notifications/99", `{"is_read":true}`)
	if otherRecipient.Code != http.StatusNotFound {
		t.Fatalf("other recipient notification status = %d, want %d", otherRecipient.Code, http.StatusNotFound)
	}
}

func TestAdminReassignmentNotifiesNewEmployee(t *testing.T) {
	now := time.Now().UTC()
	notificationWrites := 0
	driver := &testSQLDriver{
		query: func(query string, args []driver.NamedValue) ([][]driver.Value, error) {
			if strings.Contains(query, "FROM sessions s JOIN users") {
				return [][]driver.Value{{int64(1), "Mahesh", "mahesh", "mahesh@devboard.local", "admin"}}, nil
			}
			if strings.Contains(query, "FROM tasks WHERE id = $1 FOR UPDATE") {
				return [][]driver.Value{{
					int64(42), "Assigned task", "", int64(1), int64(2), "todo", "medium",
					nil, now, now,
				}}, nil
			}
			if strings.Contains(query, "SELECT EXISTS (SELECT 1 FROM users") {
				return [][]driver.Value{{true}}, nil
			}
			if strings.Contains(query, "UPDATE tasks SET assignee_id=$1 WHERE id=$2 RETURNING") {
				if args[0].Value != int64(3) || args[1].Value != int64(42) {
					t.Fatalf("assignment update args = %#v", args)
				}
				return [][]driver.Value{{
					int64(42), "Assigned task", "", int64(1), int64(3), "todo", "medium",
					nil, now, now.Add(time.Second),
				}}, nil
			}
			t.Fatalf("unexpected query: %s", query)
			return nil, nil
		},
		exec: func(query string, args []driver.NamedValue) error {
			switch {
			case strings.Contains(query, "DELETE FROM notifications") && strings.Contains(query, "recipient_user_id"):
				if args[1].Value != int64(2) {
					t.Fatalf("old notification recipient = %v, want 2", args[1].Value)
				}
			case strings.Contains(query, "DELETE FROM notifications"):
				return nil
			case strings.Contains(query, "INSERT INTO notifications"):
				notificationWrites++
				if args[0].Value != int64(3) || args[1].Value != int64(1) ||
					args[2].Value != int64(42) || args[3].Value != "task_assigned" ||
					args[4].Value != "Mahesh reassigned a task to you" {
					t.Fatalf("assignment notification args = %#v", args)
				}
			default:
				t.Fatalf("unexpected exec: %s", query)
			}
			return nil
		},
	}
	router := setupAuthTest(t, driver)
	response := requestWithSession(router, http.MethodPatch, "/tasks/42", `{"assignee_id":3}`)
	if response.Code != http.StatusOK {
		t.Fatalf("admin reassignment status = %d, want %d: %s", response.Code, http.StatusOK, response.Body)
	}
	if notificationWrites != 1 {
		t.Fatalf("assignment notification writes = %d, want 1", notificationWrites)
	}
}
