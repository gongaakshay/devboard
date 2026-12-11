BEGIN;

CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    username      VARCHAR(50) NOT NULL UNIQUE,
    name          VARCHAR(150) NOT NULL,
    email         VARCHAR(254) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          VARCHAR(20) NOT NULL
                  CONSTRAINT users_role_check CHECK (role IN ('admin', 'employee')),
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT users_username_lowercase_check CHECK (username = LOWER(username))
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash BYTEA PRIMARY KEY
               CONSTRAINT sessions_token_hash_length_check CHECK (OCTET_LENGTH(token_hash) = 32),
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT sessions_expiry_check CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee_id ON tasks(assignee_id);
CREATE INDEX IF NOT EXISTS idx_projects_owner_id ON projects(owner_id);

-- These values predate user identities and were only demo labels.
UPDATE projects p
SET owner_id = NULL
WHERE owner_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = p.owner_id);

UPDATE tasks t
SET assignee_id = NULL
WHERE assignee_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = t.assignee_id);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'projects_owner_id_fkey'
          AND conrelid = 'projects'::regclass
          AND contype = 'f'
          AND confrelid = 'users'::regclass
          AND confdeltype = 'n'
    ) THEN
        ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_owner_id_fkey;
        ALTER TABLE projects
            ADD CONSTRAINT projects_owner_id_fkey
            FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'tasks_assignee_id_fkey'
          AND conrelid = 'tasks'::regclass
          AND contype = 'f'
          AND confrelid = 'users'::regclass
          AND confdeltype = 'n'
    ) THEN
        ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_assignee_id_fkey;
        ALTER TABLE tasks
            ADD CONSTRAINT tasks_assignee_id_fkey
            FOREIGN KEY (assignee_id) REFERENCES users(id) ON DELETE SET NULL;
    END IF;
END
$$;

COMMIT;