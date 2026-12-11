import { useEffect, useState } from 'react';
import { IconX } from '@tabler/icons-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { useCreateTask } from '../../hooks/useTasks';

export function TaskCreateModal({ projectId, open, onClose, employees = [] }) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('medium');
  const [status, setStatus] = useState('todo');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const create = useCreateTask(projectId);
  const resetCreate = create.reset;

  useEffect(() => {
    if (open) resetCreate();
  }, [open, resetCreate]);

  if (!open) return null;

  async function submit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await create.mutateAsync({
        title: title.trim(),
        description,
        priority,
        status,
        due_date: dueDate || null,
        assignee_id: assigneeId ? Number(assigneeId) : null,
      });
      setTitle('');
      setDescription('');
      setDueDate('');
      setAssigneeId('');
      onClose();
    } catch {
      // The mutation error is rendered below.
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]" onMouseDown={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-task-title"
        aria-busy={create.isPending}
        className="db-card max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-xl p-5 sm:p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="db-eyebrow mb-1">Project task</p>
            <h2 id="create-task-title" className="text-[17px] font-semibold">New task</h2>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-ink-50 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 dark:hover:bg-white/5 dark:hover:text-white">
            <IconX size={18} />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <Input
            label="Title"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs to ship?"
            required
            maxLength={200}
            autoFocus
          />
          <label htmlFor="task_description" className="block">
            <span className="mb-1 block text-[12px] font-medium text-ink-600 dark:text-ink-400">Description</span>
            <textarea
              id="task_description"
              name="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional context"
              className="db-textarea min-h-[88px]"
              maxLength={2000}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-[12px] font-medium text-ink-600 dark:text-ink-400">Status</span>
              <select className="db-input" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="todo">todo</option>
                <option value="in_progress">in progress</option>
                <option value="blocked">blocked</option>
                <option value="done">done</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[12px] font-medium text-ink-600 dark:text-ink-400">Priority</span>
              <select className="db-input" value={priority} onChange={(e) => setPriority(e.target.value)}>
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
              </select>
            </label>
          </div>
          <Input
            label="Deadline"
            name="due_date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <label className="block">
            <span className="mb-1 block text-[12px] font-medium text-ink-600 dark:text-ink-400">Assign to</span>
            <select className="db-input" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
              <option value="">Unassigned</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>{employee.name} · {employee.username}</option>
              ))}
            </select>
          </label>
          {create.error && (
            <p role="alert" className="text-[12px] text-danger">{create.error.message}</p>
          )}
          <div className="flex flex-col-reverse justify-end gap-2 pt-2 sm:flex-row">
            <Button variant="secondary" onClick={onClose} disabled={create.isPending}>Cancel</Button>
            <Button type="submit" disabled={!title.trim() || create.isPending}>
              {create.isPending ? 'Creating…' : 'Create task'}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
