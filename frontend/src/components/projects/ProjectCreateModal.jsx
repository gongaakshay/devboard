import { useState } from 'react';
import { IconX } from '@tabler/icons-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { useCreateProject } from '../../hooks/useTasks';
import { useAuth } from '../../auth/AuthContext';

export function ProjectCreateModal({ open, onClose }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const create = useCreateProject();
  const { user } = useAuth();

  if (!open) return null;

  async function submit(event) {
    event.preventDefault();
    if (!name.trim()) return;
    try {
      await create.mutateAsync({ name: name.trim(), description, owner_id: user.id });
      setName('');
      setDescription('');
      onClose();
    } catch {
      // The mutation error is rendered below.
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="create-project-title" className="db-card max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-xl p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="create-project-title" className="text-[16px] font-semibold">New project</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-ink-50 hover:text-ink-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 dark:hover:bg-white/5 dark:hover:text-white">
            <IconX size={18} />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <Input
            label="Project name"
            name="project_name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            autoFocus
            maxLength={200}
          />
          <label htmlFor="project_description" className="block">
            <span className="mb-1 block text-[12px] font-medium text-ink-600 dark:text-ink-400">Description</span>
            <textarea
              id="project_description"
              name="project_description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="db-textarea min-h-[88px]"
              maxLength={2000}
            />
          </label>
          {create.error && <p role="alert" className="text-[12px] text-danger">{create.error.message}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={onClose} disabled={create.isPending}>Cancel</Button>
            <Button type="submit" disabled={!name.trim() || create.isPending}>
              {create.isPending ? 'Creating…' : 'Create project'}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
