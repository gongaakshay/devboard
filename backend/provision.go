package main

import (
	"crypto/subtle"
	"database/sql"
	"fmt"
	"io"
	"os"

	"golang.org/x/crypto/bcrypt"
	"golang.org/x/term"
)

type initialUser struct {
	name     string
	username string
	email    string
	role     string
}

var initialUsers = []initialUser{
	{name: "Mahesh", username: "mahesh", email: "mahesh@devboard.local", role: "admin"},
	{name: "Akshay", username: "akshay", email: "akshay@devboard.local", role: "employee"},
	{name: "Ajay", username: "ajay", email: "ajay@devboard.local", role: "employee"},
}

func provisionUsers(out io.Writer) error {
	if !term.IsTerminal(int(os.Stdin.Fd())) {
		return fmt.Errorf("provision-users requires an interactive terminal so passwords are not echoed")
	}
	dsn := os.Getenv("POSTGRES_URL")
	if dsn == "" {
		return fmt.Errorf("POSTGRES_URL must be set to provision accounts")
	}
	database, err := sql.Open("postgres", dsn)
	if err != nil {
		return fmt.Errorf("open database: %w", err)
	}
	defer database.Close()
	if err := database.Ping(); err != nil {
		return fmt.Errorf("connect to database: %w", err)
	}

	tx, err := database.Begin()
	if err != nil {
		return fmt.Errorf("begin account provisioning: %w", err)
	}
	defer tx.Rollback()

	for _, user := range initialUsers {
		hash, err := readPassword(out, user.username)
		if err != nil {
			return err
		}
		_, err = tx.Exec(
			`INSERT INTO users (name, username, email, password_hash, role, is_active)
			 VALUES ($1, $2, $3, $4, $5, TRUE)
			 ON CONFLICT (username) DO UPDATE SET
			   name = EXCLUDED.name, email = EXCLUDED.email,
			   password_hash = EXCLUDED.password_hash, role = EXCLUDED.role, is_active = TRUE`,
			user.name, user.username, user.email, string(hash), user.role,
		)
		if err != nil {
			return fmt.Errorf("provision account %s: %w", user.username, err)
		}
		fmt.Fprintf(out, "Provisioned %s (%s, %s).\n", user.name, user.username, user.role)
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit account provisioning: %w", err)
	}
	return nil
}

func readPassword(out io.Writer, username string) ([]byte, error) {
	for {
		fmt.Fprintf(out, "Password for %s (minimum 12 characters): ", username)
		password, err := term.ReadPassword(int(os.Stdin.Fd()))
		fmt.Fprintln(out)
		if err != nil {
			return nil, fmt.Errorf("read password for %s: %w", username, err)
		}
		if len(password) < 12 {
			for i := range password {
				password[i] = 0
			}
			fmt.Fprintln(out, "Password must be at least 12 characters.")
			continue
		}
		if len(password) > 72 {
			for i := range password {
				password[i] = 0
			}
			fmt.Fprintln(out, "Password must be at most 72 bytes (bcrypt limit).")
			continue
		}
		fmt.Fprintf(out, "Confirm password for %s: ", username)
		confirmation, err := term.ReadPassword(int(os.Stdin.Fd()))
		fmt.Fprintln(out)
		if err != nil {
			for i := range password {
				password[i] = 0
			}
			return nil, fmt.Errorf("confirm password for %s: %w", username, err)
		}
		if subtle.ConstantTimeCompare(password, confirmation) != 1 {
			for i := range password {
				password[i] = 0
			}
			for i := range confirmation {
				confirmation[i] = 0
			}
			fmt.Fprintln(out, "Passwords do not match.")
			continue
		}
		hash, err := bcrypt.GenerateFromPassword(password, bcrypt.DefaultCost)
		for i := range password {
			password[i] = 0
		}
		for i := range confirmation {
			confirmation[i] = 0
		}
		if err != nil {
			return nil, fmt.Errorf("hash password for %s: %w", username, err)
		}
		return hash, nil
	}
}
