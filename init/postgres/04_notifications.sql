BEGIN;

CREATE TABLE IF NOT EXISTS notifications (
    id                BIGSERIAL PRIMARY KEY,
    recipient_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    actor_user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
    task_id           INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    type              VARCHAR(32) NOT NULL
                      CHECK (type IN (
                          'task_assigned',
                          'task_updated',
                          'task_status',
                          'task_blocked',
                          'deadline_upcoming',
                          'deadline_overdue'
                      )),
    message           TEXT NOT NULL,
    is_read           BOOLEAN NOT NULL DEFAULT FALSE,
    notification_key  TEXT NOT NULL UNIQUE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_created
    ON notifications(recipient_user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_unread
    ON notifications(recipient_user_id, created_at DESC)
    WHERE is_read = FALSE;
CREATE INDEX IF NOT EXISTS idx_notifications_task_id
    ON notifications(task_id);

COMMIT;
