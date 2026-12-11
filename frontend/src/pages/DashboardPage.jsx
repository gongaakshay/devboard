import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconAlertCircle, IconArrowRight, IconClock, IconPlus } from '@tabler/icons-react';
import { useAuth } from '../auth/AuthContext';
import { useAllProjectTasks, useEmployees, useProjects } from '../hooks/useTasks';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/Badge';
import { ProjectCreateModal } from '../components/projects/ProjectCreateModal';
import { Avatar } from '../components/ui/Avatar';

export function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const { data: projectData, isLoading: projectsLoading, error: projectsError } = useProjects();
  const projects = useMemo(() => projectData?.projects || [], [projectData?.projects]);
  const { tasks, isLoading: tasksLoading, error: tasksError } = useAllProjectTasks(projects);
  const { data: employeeData, isLoading: employeesLoading, error: employeesError } = useEmployees(isAdmin);
  const [createProject, setCreateProject] = useState(false);
  const employees = employeeData?.employees || [];

  const counts = useMemo(() => tasks.reduce((result, task) => {
    result[task.status] = (result[task.status] || 0) + 1;
    return result;
  }, {}), [tasks]);
  const tasksByProject = useMemo(() => {
    const grouped = new Map();
    for (const task of tasks) {
      const current = grouped.get(task.project_id) || [];
      current.push(task);
      grouped.set(task.project_id, current);
    }
    return grouped;
  }, [tasks]);
  const projectNames = useMemo(
    () => new Map(projects.map((project) => [project.id, project.name])),
    [projects],
  );
  const overdueTasks = useMemo(
    () => tasks.filter((task) => task.status !== 'done' && daysUntil(task.due_date) < 0),
    [tasks],
  );
  const attentionTasks = useMemo(
    () => tasks
      .filter((task) => task.status !== 'done'
        && (task.status === 'blocked' || (task.due_date && daysUntil(task.due_date) <= 7)))
      .sort((a, b) => {
        const aDays = daysUntil(a.due_date);
        const bDays = daysUntil(b.due_date);
        return (aDays ?? Number.MAX_SAFE_INTEGER) - (bDays ?? Number.MAX_SAFE_INTEGER);
      })
      .slice(0, 6),
    [tasks],
  );
  const attentionTaskIds = useMemo(
    () => new Set(attentionTasks.map((task) => task.id)),
    [attentionTasks],
  );
  const loading = projectsLoading || tasksLoading || (isAdmin && employeesLoading);
  const taskDataError = projectsError || tasksError;

  return (
    <main className="db-page space-y-6">
      <header className="db-rise flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="db-eyebrow mb-2">Workspace overview</p>
          <h1 className="db-page-title">Welcome back, {user.name}</h1>
          <p className="mt-2 text-[13px] text-ink-600 dark:text-ink-400">
            {isAdmin
              ? 'A clear view of project progress, workload and upcoming deadlines.'
              : 'Your assigned work, project progress and upcoming deadlines.'}
          </p>
        </div>
        {isAdmin && (
          <Button onClick={() => setCreateProject(true)}>
            <IconPlus size={15} /> New project
          </Button>
        )}
      </header>

      {(taskDataError || employeesError) && (
        <div role="alert" className="db-card p-4 text-[13px] text-danger">
          Could not load workspace data: {(taskDataError || employeesError).message}
        </div>
      )}

      {loading ? (
        <div role="status" className="db-card p-6 text-center text-[13px] text-ink-400">
          Loading workspace…
        </div>
      ) : taskDataError ? null : (
        <>
          <section aria-label="Task statistics" className="db-rise db-rise-1 db-card grid grid-cols-2 divide-x divide-y divide-ink-100 overflow-hidden dark:divide-white/10 lg:grid-cols-4 lg:divide-y-0">
            <Metric label="Completed" value={counts.done || 0} tone="success" />
            <Metric label="In progress" value={counts.in_progress || 0} tone="accent" />
            <Metric label="Blocked" value={counts.blocked || 0} tone="danger" />
            <Metric label="Overdue" value={overdueTasks.length} tone="warning" />
          </section>

          <section className="db-rise db-rise-2 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
            <ProjectsPanel projects={projects} tasksByProject={tasksByProject} />
            <AttentionPanel tasks={attentionTasks} projectNames={projectNames} />
          </section>

          <section className="db-rise db-rise-3 grid gap-4 lg:grid-cols-2">
            {isAdmin ? (
              <>
                <WorkloadPanel employees={employees} tasks={tasks} />
                <RecentTasksPanel tasks={tasks} projectNames={projectNames} excludeIds={attentionTaskIds} />
              </>
            ) : (
              <>
                <RecentTasksPanel
                  tasks={tasks}
                  projectNames={projectNames}
                  excludeIds={attentionTaskIds}
                  title="Your tasks"
                />
                <ProgressPanel tasks={tasks} completed={counts.done || 0} />
              </>
            )}
          </section>
        </>
      )}

      <ProjectCreateModal open={createProject} onClose={() => setCreateProject(false)} />
    </main>
  );
}

function Metric({ label, value, tone }) {
  const tones = {
    success: 'text-success',
    accent: 'text-accent',
    danger: 'text-danger',
    warning: 'text-warning',
  };
  return (
    <div className="px-4 py-4 sm:px-5 sm:py-5">
      <p className="text-[12px] font-medium text-ink-600 dark:text-ink-400">{label}</p>
      <p className={`mt-2 text-[28px] font-semibold leading-none tracking-[-0.04em] ${tones[tone]}`}>
        {value}
      </p>
    </div>
  );
}

function PanelHeading({ title, detail }) {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-ink-100 px-4 py-3.5 dark:border-white/10 sm:px-5">
      <h2 className="db-panel-title">{title}</h2>
      {detail && <span className="text-[11px] text-ink-400">{detail}</span>}
    </header>
  );
}

function ProjectsPanel({ projects, tasksByProject }) {
  return (
    <section className="db-card overflow-hidden">
      <PanelHeading title="Projects" detail={`${projects.length} total`} />
      {projects.length ? (
        <ul className="divide-y divide-ink-100 dark:divide-white/10">
          {projects.map((project) => {
            const projectTasks = tasksByProject.get(project.id) || [];
            const completed = projectTasks.filter((task) => task.status === 'done').length;
            const progress = projectTasks.length ? Math.round((completed / projectTasks.length) * 100) : 0;
            return (
              <li key={project.id}>
                <Link
                  to={`/projects/${project.id}`}
                  className="group block px-4 py-3.5 transition-colors hover:bg-ink-50/80 dark:hover:bg-white/[0.03] sm:px-5"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-subtle text-[11px] font-semibold text-accent dark:bg-accent/15">
                      {project.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink-950 dark:text-white">
                      {project.name}
                    </span>
                    <span className="text-[11px] text-ink-400">{completed}/{projectTasks.length}</span>
                    <IconArrowRight size={14} className="text-ink-400 opacity-0 transition-opacity group-hover:opacity-100" />
                  </div>
                  <div className="ml-11 mt-2.5 h-1.5 overflow-hidden rounded-full bg-ink-100 dark:bg-white/10">
                    <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${progress}%` }} />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyPanel message="No projects are available yet." />
      )}
    </section>
  );
}

function AttentionPanel({ tasks, projectNames }) {
  return (
    <section className="db-card overflow-hidden">
      <PanelHeading title="Needs attention" detail={`${tasks.length} items`} />
      {tasks.length ? (
        <ul className="divide-y divide-ink-100 dark:divide-white/10">
          {tasks.map((task) => {
            const days = daysUntil(task.due_date);
            return (
              <li key={task.id}>
                <Link
                  to={`/projects/${task.project_id}`}
                  className="flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-ink-50/80 dark:hover:bg-white/[0.03] sm:px-5"
                >
                  <span className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    days !== null && days < 0
                      ? 'bg-warning-bg text-warning dark:bg-amber-400/10 dark:text-amber-300'
                      : 'bg-accent-subtle text-accent dark:bg-accent/15'
                  }`}>
                    {days !== null
                      ? <IconClock size={15} />
                      : <IconAlertCircle size={15} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-ink-950 dark:text-white">{task.title}</span>
                    <span className="mt-1 block truncate text-[11px] text-ink-400">
                      {projectNames.get(task.project_id) || `Project #${task.project_id}`}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={task.status} />
                    {task.due_date && <DueLabel date={task.due_date} />}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="px-5 py-10 text-center">
          <span className="mx-auto inline-flex h-9 w-9 items-center justify-center rounded-full bg-success-bg text-success dark:bg-emerald-500/10 dark:text-emerald-300">
            <IconClock size={16} />
          </span>
          <p className="mt-3 text-[13px] font-medium">Nothing urgent</p>
          <p className="mt-1 text-[12px] text-ink-400">No blocked tasks or deadlines in the next 7 days.</p>
        </div>
      )}
    </section>
  );
}

function DueLabel({ date }) {
  const days = daysUntil(date);
  const label = days < 0
    ? `${Math.abs(days)}d overdue`
    : days === 0
      ? 'Due today'
      : days === 1
        ? 'Due tomorrow'
        : new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return (
    <span className={`text-[10px] ${days < 0 ? 'font-medium text-danger' : 'text-ink-400'}`}>
      {label}
    </span>
  );
}

function WorkloadPanel({ employees, tasks }) {
  return (
    <section className="db-card overflow-hidden">
      <PanelHeading title="Employee workload" detail={`${employees.length} employees`} />
      {employees.length ? (
        <ul className="divide-y divide-ink-100 dark:divide-white/10">
          {employees.map((employee) => {
            const assigned = tasks.filter((task) => task.assignee_id === employee.id);
            const active = assigned.filter((task) => task.status !== 'done').length;
            const share = assigned.length ? Math.round((active / assigned.length) * 100) : 0;
            return (
              <li key={employee.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                <Avatar name={employee.name} username={employee.username} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">{employee.name}</span>
                  <span className="mt-1 block h-1.5 max-w-48 overflow-hidden rounded-full bg-ink-100 dark:bg-white/10">
                    <span className="block h-full rounded-full bg-accent" style={{ width: `${share}%` }} />
                  </span>
                </span>
                <span className="shrink-0 text-[11px] text-ink-400">{active} active · {assigned.length} total</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyPanel message="No employees are available." />
      )}
    </section>
  );
}

function RecentTasksPanel({ tasks, projectNames, excludeIds, title = 'Recent tasks' }) {
  const remaining = tasks.filter((task) => !excludeIds.has(task.id));
  const recent = [...remaining].sort((a, b) => b.id - a.id).slice(0, 6);
  return (
    <section className="db-card overflow-hidden">
      <PanelHeading title={title} detail={`${remaining.length} other`} />
      {recent.length ? (
        <ul className="divide-y divide-ink-100 dark:divide-white/10">
          {recent.map((task) => (
            <li key={task.id}>
              <Link
                to={`/projects/${task.project_id}`}
                className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-ink-50/80 dark:hover:bg-white/[0.03] sm:px-5"
              >
                <span className="w-8 shrink-0 text-[10px] text-ink-400">#{task.id}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">{task.title}</span>
                  <span className="mt-1 block truncate text-[11px] text-ink-400">
                    {projectNames.get(task.project_id) || `Project #${task.project_id}`}
                  </span>
                </span>
                <StatusBadge status={task.status} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyPanel message={tasks.length ? 'All other tasks are listed in Needs attention.' : 'No tasks are assigned yet.'} />
      )}
    </section>
  );
}

function ProgressPanel({ tasks, completed }) {
  const total = tasks.length;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  const dueSoon = tasks.filter((task) => task.status !== 'done'
    && task.due_date && daysUntil(task.due_date) >= 0 && daysUntil(task.due_date) <= 7).length;
  return (
    <section className="db-card p-5 sm:p-6">
      <p className="db-eyebrow">Your progress</p>
      <div className="mt-3 flex items-end justify-between gap-4">
        <div>
          <p className="text-[32px] font-semibold leading-none tracking-[-0.04em]">{percent}%</p>
          <p className="mt-2 text-[12px] text-ink-400">{completed} of {total} tasks completed</p>
        </div>
        <p className="text-right text-[12px] text-ink-600 dark:text-ink-400">
          <span className="block text-[20px] font-semibold text-ink-950 dark:text-white">{dueSoon}</span>
          due this week
        </p>
      </div>
      <div className="mt-5 h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-white/10">
        <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <StatusBadge status="todo" />
        <span className="text-[11px] text-ink-400">{tasks.filter((task) => task.status === 'todo').length} to do</span>
        <StatusBadge status="in_progress" />
        <span className="text-[11px] text-ink-400">{tasks.filter((task) => task.status === 'in_progress').length} in progress</span>
      </div>
    </section>
  );
}

function EmptyPanel({ message }) {
  return <p className="px-5 py-10 text-center text-[12px] text-ink-400">{message}</p>;
}

function daysUntil(date) {
  if (!date) return null;
  const due = new Date(`${date}T00:00:00`);
  if (Number.isNaN(due.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - today.getTime()) / 86_400_000);
}
