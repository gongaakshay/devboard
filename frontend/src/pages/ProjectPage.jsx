import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  IconPlus, IconDatabase, IconBolt,
  IconLayoutKanban, IconList, IconSearch,
} from '@tabler/icons-react';
import { useAuth } from '../auth/AuthContext';
import { useEmployees, useProjects, useTasks, useUpdateTask } from '../hooks/useTasks';
import { Button } from '../components/ui/Button';
import { TaskList } from '../components/tasks/TaskList';
import { TaskCreateModal } from '../components/tasks/TaskCreateModal';
import { KanbanBoard } from '../components/tasks/KanbanBoard';

const STATUSES = ['all', 'todo', 'in_progress', 'blocked', 'done'];
const VIEW_KEY = 'devboard.view';

export function ProjectPage() {
  const { id } = useParams();
  const projectId = Number(id);
  const { isAdmin } = useAuth();
  const { data: projectData } = useProjects();
  const project = projectData?.projects?.find((item) => item.id === projectId);
  const { data, isLoading, error } = useTasks(projectId);
  const { data: employeeData, error: employeesError } = useEmployees(isAdmin);
  const employees = employeeData?.employees || [];
  const update = useUpdateTask();
  const [filter, setFilter] = useState('all');
  const [modal, setModal] = useState(false);
  const [query, setQuery] = useState('');
  const [view, setView] = useState(() => localStorage.getItem(VIEW_KEY) || 'board');

  useEffect(() => {
    localStorage.setItem(VIEW_KEY, view);
  }, [view]);

  const allTasks = data?.tasks || [];
  const tasks = allTasks.filter((task) =>
    (filter === 'all' || task.status === filter) &&
    task.title.toLowerCase().includes(query.trim().toLowerCase()));
  const source = data?.source;

  function updateStatus(taskId, status) {
    update.mutate({ id: taskId, status });
  }

  function updateAssignee(taskId, assigneeId) {
    update.mutate({ id: taskId, assignee_id: assigneeId });
  }

  return (
    <main className="db-page space-y-6">
      <header className="db-rise flex items-end justify-between gap-4 flex-wrap">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2">
            <p className="db-eyebrow">Project / {projectId}</p>
            {source && <SourceBadge source={source} />}
          </div>
          <h1 className="db-page-title">
            {project?.name || `Project ${projectId}`}
          </h1>
          <p className="mt-2 text-[13px] text-ink-600 dark:text-ink-400">
            {allTasks.length} {allTasks.length === 1 ? 'task' : 'tasks'}
            {project?.description ? ` · ${project.description}` : ' · Project tasks and progress'}
          </p>
        </div>
        {isAdmin && (
          <Button onClick={() => setModal(true)}>
            <IconPlus size={14} /> New task
          </Button>
        )}
      </header>

      <div className="db-rise db-rise-1 flex flex-col gap-3 rounded-card border border-ink-100 bg-white p-3 dark:border-white/10 dark:bg-[#181C24] sm:flex-row sm:items-center sm:justify-between">
        <label className="relative w-full sm:max-w-xs">
          <IconSearch size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            type="search"
            aria-label="Filter project tasks"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter this project"
            className="db-input pl-9"
          />
        </label>
        {view === 'list' ? (
          <nav className="flex items-center gap-1 text-[12px]">
            {STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFilter(s)}
                className={`h-8 rounded-md px-2.5 text-[11px] font-medium capitalize transition-colors
                  ${filter === s
                    ? 'bg-accent text-white'
                    : 'text-ink-600 dark:text-ink-400 hover:bg-ink-50 dark:hover:bg-white/5'}`}
              >
                {s === 'in_progress' ? 'in progress' : s}
              </button>
            ))}
          </nav>
        ) : <span className="hidden flex-1 sm:block" />}

        <SegmentedToggle
          value={view}
          onChange={setView}
          options={[
            { v: 'board', label: 'Board', icon: IconLayoutKanban },
            { v: 'list',  label: 'List',  icon: IconList },
          ]}
        />
      </div>

      <div className="db-rise db-rise-2">
        {employeesError && (
          <div role="alert" className="db-card mb-3 p-3 text-[12px] text-danger">
            Could not load employee assignment options: {employeesError.message}
          </div>
        )}
        {isLoading ? (
          <div role="status" className="db-card p-8 text-center text-ink-400 text-[13px]">Loading tasks…</div>
        ) : error ? (
          <div role="alert" className="db-card p-6 text-center text-[13px] text-danger">{error.message}</div>
        ) : projectData && !project ? (
          <div className="db-card p-6 text-center text-ink-400 text-[13px]">Project not found or unavailable.</div>
        ) : update.error ? (
          <div role="alert" className="db-card mb-3 p-3 text-[12px] text-danger">{update.error.message}</div>
        ) : null}
        {!isLoading && !error && project && (
          view === 'board' ? (
            <KanbanBoard
              projectId={projectId}
              tasks={tasks}
              employees={employees}
              canReassign={isAdmin}
            />
          ) : (
            <TaskList
              tasks={tasks}
              employees={employees}
              onStatusChange={updateStatus}
              onAssigneeChange={isAdmin ? updateAssignee : undefined}
            />
          )
        )}
      </div>

      {isAdmin && (
        <TaskCreateModal
          projectId={projectId}
          open={modal}
          onClose={() => setModal(false)}
          employees={employees}
        />
      )}
    </main>
  );
}

function SourceBadge({ source }) {
  const isCache = source === 'cache';
  return (
    <span
      title="Where this task list came from on the last fetch"
      className={`db-chip font-mono
        ${isCache
          ? 'bg-accent-subtle dark:bg-accent/15 text-accent-muted dark:text-accent'
          : 'bg-success-bg text-[#136B4B] dark:bg-emerald-500/10 dark:text-emerald-300'}`}
    >
      {isCache ? <IconBolt size={11} stroke={2} /> : <IconDatabase size={11} stroke={2} />}
      source: {source}
    </span>
  );
}

function SegmentedToggle({ value, onChange, options }) {
  return (
    <div
      role="tablist"
      aria-label="View"
      data-testid="view-toggle"
      className="inline-flex shrink-0 rounded-lg border border-ink-100 bg-ink-50 p-0.5 dark:border-white/10 dark:bg-white/[0.04]"
    >
      {options.map((opt) => {
        const active = value === opt.v;
        return (
          <button
            key={opt.v}
            role="tab"
            aria-selected={active}
            data-testid={`view-toggle-${opt.v}`}
            onClick={() => onChange(opt.v)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition-colors
              ${active
                ? 'bg-white text-ink-950 shadow-sm dark:bg-[#181C24] dark:text-white'
                : 'text-ink-600 dark:text-ink-400 hover:text-ink-950 dark:hover:text-white'}`}
          >
            <opt.icon size={13} stroke={1.7} /> {opt.label}
          </button>
        );
      })}
    </div>
  );
}
