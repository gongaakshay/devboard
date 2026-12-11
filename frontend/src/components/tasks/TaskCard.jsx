import { IconClock, IconUser, IconGripVertical } from '@tabler/icons-react';
import { StatusBadge, PriorityBadge } from '../ui/Badge';
import { Avatar } from '../ui/Avatar';

export function TaskCard({
  task,
  assigneeName = '',
  employees = [],
  draggable = false,
  showStatus = true,
  onDragStart,
  onDragEnd,
  onStatusChange,
  onAssigneeChange,
  onClick,
}) {
  const assignee = employees.find((employee) => employee.id === task.assignee_id);
  const due = task.due_date
    ? new Date(`${task.due_date}T00:00:00`).toLocaleDateString()
    : null;
  return (
    <article
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      data-testid={`task-card-${task.id}`}
      className={`db-card group rounded-lg p-3 transition-all hover:border-accent/40 hover:shadow-[0_4px_14px_-8px_rgba(16,24,40,0.2)] dark:hover:shadow-none ${
        draggable ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
    >
      <div className="flex items-center gap-2">
        {draggable && (
          <IconGripVertical
            size={14}
            stroke={1.6}
            className="text-ink-400 opacity-0 group-hover:opacity-100 transition shrink-0"
          />
        )}
        <span className="shrink-0 text-[10px] text-ink-400">#{task.id}</span>
        <h3 className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink-950 dark:text-white">{task.title}</h3>
        {showStatus && <StatusBadge status={task.status} />}
        {assigneeName && <Avatar name={assigneeName} username={assignee?.username} size={22} />}
      </div>
      {task.description && (
        <p className="mt-2 line-clamp-2 text-[11px] leading-4 text-ink-600 dark:text-ink-400">
          {task.description}
        </p>
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-ink-600 dark:text-ink-400">
        <PriorityBadge priority={task.priority} />
        {due && (
          <span className="inline-flex items-center gap-1">
            <IconClock size={12} stroke={1.6} /> {due}
          </span>
        )}
        {task.assignee_id && (
          <span className="inline-flex min-w-0 items-center gap-1">
            <IconUser size={12} stroke={1.6} /> {assigneeName || 'Assigned'}
          </span>
        )}
      </div>
      {(onStatusChange || onAssigneeChange) && (
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2 border-t border-ink-100 pt-2.5 dark:border-white/10">
          {onStatusChange && (
            <label className="flex items-center gap-1.5 text-[11px] text-ink-500">
              Status
              <select
                aria-label={`Status for ${task.title}`}
                value={task.status}
                onChange={(event) => onStatusChange(task.id, event.target.value)}
                onClick={(event) => event.stopPropagation()}
                className="max-w-32 rounded-md border border-ink-100 bg-white px-2 py-1.5 text-[11px] text-ink-950 outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-white/10 dark:bg-[#11151B] dark:text-white"
              >
                <option value="todo">To do</option>
                <option value="in_progress">In progress</option>
                <option value="blocked">Blocked</option>
                <option value="done">Done</option>
              </select>
            </label>
          )}
          {onAssigneeChange && (
            <label className="ml-auto flex min-w-0 items-center gap-1.5 text-[11px] text-ink-500">
              Assignee
              <select
                aria-label={`Assignee for ${task.title}`}
                value={task.assignee_id || ''}
                onChange={(event) => onAssigneeChange(task.id, event.target.value ? Number(event.target.value) : null)}
                onClick={(event) => event.stopPropagation()}
                className="max-w-36 rounded-md border border-ink-100 bg-white px-2 py-1.5 text-[11px] text-ink-950 outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 dark:border-white/10 dark:bg-[#11151B] dark:text-white"
              >
                <option value="">Unassigned</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>{employee.name}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
    </article>
  );
}
