import { useState, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { TaskCard } from './TaskCard';
import { useUpdateTask } from '../../hooks/useTasks';

const COLUMNS = [
  { id: 'todo',        label: 'To do',       count: 'text-ink-600 dark:text-ink-400', stripe: 'bg-ink-100 dark:bg-white/20' },
  { id: 'in_progress', label: 'In progress', count: 'text-accent dark:text-accent', stripe: 'bg-accent' },
  { id: 'blocked',     label: 'Blocked',     count: 'text-danger dark:text-rose-300', stripe: 'bg-danger' },
  { id: 'done',        label: 'Done',        count: 'text-success dark:text-emerald-300', stripe: 'bg-success' },
];

export function KanbanBoard({ projectId, tasks, employees = [], canReassign = false }) {
  const update = useUpdateTask();
  const qc = useQueryClient();
  const [dragging, setDragging] = useState(null);
  const [hoverColumn, setHoverColumn] = useState(null);

  const grouped = useMemo(() => {
    const out = Object.fromEntries(COLUMNS.map((c) => [c.id, []]));
    for (const t of tasks) {
      const bucket = out[t.status] || (out[t.status] = []);
      bucket.push(t);
    }
    return out;
  }, [tasks]);

  function handleDragStart(task) {
    return (e) => {
      setDragging({ id: task.id, fromStatus: task.status });
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(task.id));
    };
  }

  function handleDragEnd() {
    setDragging(null);
    setHoverColumn(null);
  }

  function handleDragOver(columnId) {
    return (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (hoverColumn !== columnId) setHoverColumn(columnId);
    };
  }

  function handleDragLeave(columnId) {
    return () => {
      if (hoverColumn === columnId) setHoverColumn(null);
    };
  }

  function handleDrop(columnId) {
    return (e) => {
      e.preventDefault();
      setHoverColumn(null);
      if (!dragging || dragging.fromStatus === columnId) {
        setDragging(null);
        return;
      }
      const id = dragging.id;
      setDragging(null);

      patchTask(id, { status: columnId });
    };
  }

  function patchTask(id, patch) {
    const previous = qc.getQueryData(['tasks', projectId]);
    qc.setQueryData(['tasks', projectId], (old) => {
      if (!old?.tasks) return old;
      return { ...old, tasks: old.tasks.map((task) => (task.id === id ? { ...task, ...patch } : task)) };
    });
    update.mutate(
      { id, ...patch },
      {
        onError: () => qc.setQueryData(['tasks', projectId], previous),
        onSettled: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
      },
    );
  }

  return (
    <div className="space-y-3">
      {update.error && <p role="alert" className="db-card p-3 text-[12px] text-danger">{update.error.message}</p>}
      <div data-testid="kanban-board" className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {COLUMNS.map((col) => {
        const items = grouped[col.id] || [];
        const isHover = hoverColumn === col.id;
        return (
          <section
            key={col.id}
            aria-label={`${col.label} tasks`}
            aria-busy={update.isPending}
            data-testid={`kanban-column-${col.id}`}
            onDragOver={handleDragOver(col.id)}
            onDragLeave={handleDragLeave(col.id)}
            onDrop={handleDrop(col.id)}
            className={`group relative flex flex-col rounded-card overflow-hidden
              border transition
              ${isHover
                ? 'border-accent shadow-focus'
                : 'border-ink-100/80 dark:border-white/10'}
              bg-ink-50/50 dark:bg-white/[0.02]`}
          >
            <span className={`h-[2px] ${col.stripe}`} />

            <header className="flex items-center gap-2 px-3 pb-2 pt-3">
              <span className={`h-1.5 w-1.5 rounded-full ${col.stripe}`} />
              <h3 className="text-[12px] font-semibold text-ink-600 dark:text-ink-400">
                {col.label}
              </h3>
              <span className={`ml-auto inline-flex items-center justify-center min-w-[20px] h-[18px]
                px-1.5 rounded-full text-[10px] font-mono font-medium
                bg-white dark:bg-white/10 ${col.count}
                border border-ink-100 dark:border-transparent`}>
                {items.length}
              </span>
            </header>

            <div className="flex-1 p-2 pt-0 space-y-1.5 min-h-[140px]">
              {items.length === 0 && (
                <div className="mt-1 rounded-lg border border-dashed border-ink-100 px-2 py-7 text-center text-[11px] text-ink-400 dark:border-white/10">
                  Drop a task here
                </div>
              )}
              {items.map((t) => (
                <div
                  key={t.id}
                  className={dragging?.id === t.id ? 'scale-[0.98] opacity-40 transition' : 'transition'}
                >
                  <TaskCard
                    task={t}
                    employees={employees}
                    assigneeName={employees.find((employee) => employee.id === t.assignee_id)?.name}
                    draggable
                    showStatus={false}
                    onStatusChange={(taskId, status) => patchTask(taskId, { status })}
                    onAssigneeChange={canReassign
                      ? (taskId, assigneeId) => patchTask(taskId, { assignee_id: assigneeId })
                      : undefined}
                    onDragStart={handleDragStart(t)}
                    onDragEnd={handleDragEnd}
                  />
                </div>
              ))}
            </div>
          </section>
        );
        })}
      </div>
    </div>
  );
}
