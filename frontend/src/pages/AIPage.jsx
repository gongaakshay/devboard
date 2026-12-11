import { useState } from 'react';
import { IconSparkles } from '@tabler/icons-react';
import { AIChat } from '../components/ai/AIChat';
import { useProjects } from '../hooks/useTasks';

export function AIPage() {
  const { data, isLoading, error } = useProjects();
  const projects = data?.projects || [];
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const projectId = projects.some((project) => project.id === selectedProjectId)
    ? selectedProjectId
    : projects[0]?.id;

  return (
    <main className="db-page max-w-4xl space-y-6">
      <header className="flex items-start gap-3">
        <span className="mt-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-subtle text-accent dark:bg-accent/15">
          <IconSparkles size={19} />
        </span>
        <div>
          <p className="db-eyebrow mb-2">Self-hosted assistant</p>
          <h1 className="db-page-title">AI Assistant</h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-5 text-ink-600 dark:text-ink-400">
            Ask questions or summarize tasks from a project you can access. Responses stream from the existing private model service.
          </p>
        </div>
      </header>

      {error && <p role="alert" className="db-card p-4 text-[13px] text-danger">{error.message}</p>}
      {isLoading ? (
        <div role="status" className="db-card p-6 text-[13px] text-ink-400">Loading projects…</div>
      ) : error ? null : !projects.length ? (
        <div className="db-card px-6 py-10 text-center">
          <p className="text-[14px] font-medium">No authorized projects</p>
          <p className="mt-1 text-[12px] text-ink-400">There are no projects available for your account.</p>
        </div>
      ) : (
        <>
          <section className="db-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <label className="block min-w-0 flex-1">
              <span className="mb-1.5 block text-[12px] font-medium text-ink-600 dark:text-ink-400">
                Project context
              </span>
              <select
                className="db-input"
                value={projectId}
                onChange={(event) => setSelectedProjectId(Number(event.target.value))}
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>{project.name}</option>
                ))}
              </select>
            </label>
            <p className="max-w-xs text-[11px] leading-5 text-ink-400">
              The assistant uses this project and your current account permissions as context.
            </p>
          </section>

          <section className="db-card p-4 sm:p-6">
            <AIChat projectId={projectId} />
          </section>
        </>
      )}
    </main>
  );
}
