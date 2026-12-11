import { Link } from 'react-router-dom';
import { IconBell, IconCheck, IconClock, IconAlertCircle, IconUser } from '@tabler/icons-react';
import { useTaskNotifications } from '../hooks/useTasks';
import { StatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Avatar } from '../components/ui/Avatar';

const icons = {
  deadline_overdue: IconClock,
  deadline_upcoming: IconClock,
  task_blocked: IconAlertCircle,
  task_assigned: IconUser,
  task_status: IconCheck,
  task_updated: IconBell,
  overdue: IconClock,
  upcoming: IconClock,
  blocked: IconAlertCircle,
  assigned: IconUser,
};

export function NotificationsPage() {
  const {
    notifications, unreadCount, isRead, markRead, markAllRead,
    isMarkingAllRead, isLoading, error,
  } = useTaskNotifications();

  return (
    <main className="db-page max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="db-eyebrow mb-2">Task alerts</p>
          <h1 className="db-page-title">Notifications</h1>
          <p className="mt-2 text-[13px] text-ink-600 dark:text-ink-400">
            Assignments, blocked work and deadlines from your authorized tasks.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-accent-subtle px-2.5 py-1 text-[11px] font-medium text-accent-strong dark:bg-accent/15 dark:text-accent">
            {unreadCount} unread
          </span>
          {!!unreadCount && (
            <Button variant="secondary" onClick={markAllRead} disabled={isMarkingAllRead}>
              <IconCheck size={14} /> Mark all read
            </Button>
          )}
        </div>
      </header>

      {error && <p role="alert" className="db-card p-4 text-[13px] text-danger">{error.message}</p>}
      {isLoading ? (
        <div role="status" className="db-card p-8 text-center text-[13px] text-ink-400">
          Loading notifications…
        </div>
      ) : error ? null : notifications.length ? (
        <section className="db-card overflow-hidden">
          <header className="flex items-center justify-between border-b border-ink-100 px-4 py-3.5 dark:border-white/10 sm:px-5">
            <h2 className="db-panel-title">Recent task alerts</h2>
            <span className="text-[11px] text-ink-400">{notifications.length} total</span>
          </header>
          <ul className="divide-y divide-ink-100 dark:divide-white/10">
            {notifications.map((item) => {
              const Icon = icons[item.type] || IconBell;
              const unread = !isRead(item.id);
              const overdue = item.type === 'overdue' || item.type === 'deadline_overdue';
              const blocked = item.type === 'blocked' || item.type === 'task_blocked';
              const upcoming = item.type === 'upcoming' || item.type === 'deadline_upcoming';
              return (
                <li key={item.id}>
                  <Link
                    to={`/projects/${item.project_id}`}
                    onClick={() => markRead(item.id)}
                    className="flex items-start gap-3 px-4 py-4 transition-colors hover:bg-ink-50/80 dark:hover:bg-white/[0.03] sm:px-5"
                  >
                    <span className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      overdue
                        ? 'bg-warning-bg text-warning dark:bg-amber-400/10 dark:text-amber-300'
                        : blocked
                          ? 'bg-danger-bg text-danger dark:bg-rose-400/10 dark:text-rose-300'
                          : 'bg-accent-subtle text-accent dark:bg-accent/15'
                    }`}>
                      <Icon size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-medium">{item.message}</span>
                        {upcoming && <StatusBadge status="todo" />}
                        {overdue && <StatusBadge status="overdue" />}
                        {blocked && <StatusBadge status="blocked" />}
                        {unread && (
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-accent">
                            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                            Unread
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block truncate text-[13px] text-ink-950 dark:text-white">{item.title}</span>
                      <span className="mt-1 block text-[11px] text-ink-400">
                        {item.project_name || `Project #${item.project_id}`}
                        {item.due_date ? ` · Due ${item.due_date}` : ''}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-400">
                        {item.actor_name && (
                          <span className="inline-flex items-center gap-1.5">
                            <Avatar name={item.actor_name} username={item.actor_username} size={18} />
                            {item.actor_name}
                          </span>
                        )}
                        {item.created_at && <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString()}</time>}
                      </span>
                    </span>
                    <span className="hidden shrink-0 rounded-md bg-ink-50 px-2 py-1 text-[10px] capitalize text-ink-600 dark:bg-white/5 dark:text-ink-400 sm:inline-flex">
                      {item.type.replaceAll('_', ' ')}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <section className="db-card px-6 py-12 text-center">
          <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-success-bg text-success dark:bg-emerald-500/10 dark:text-emerald-300">
            <IconCheck size={20} />
          </span>
          <h2 className="mt-4 text-[15px] font-semibold">You’re all caught up</h2>
          <p className="mx-auto mt-1.5 max-w-sm text-[12px] leading-5 text-ink-400">
            There are no task assignments, activity updates, blockers or deadline alerts for your account.
          </p>
        </section>
      )}
    </main>
  );
}
