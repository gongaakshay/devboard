import { useMemo } from 'react';
import { useAuth } from '../auth/AuthContext';
import { useAllProjectTasks, useEmployees, useProjects } from '../hooks/useTasks';
import { Avatar } from '../components/ui/Avatar';

export function AnalyticsPage() {
  const { isAdmin } = useAuth();
  const { data: projectData, isLoading: projectsLoading, error: projectsError } = useProjects();
  const projects = useMemo(() => projectData?.projects || [], [projectData?.projects]);
  const { tasks, isLoading: tasksLoading, error: tasksError } = useAllProjectTasks(projects);
  const { data: employeeData, isLoading: employeesLoading, error: employeesError } = useEmployees(isAdmin);
  const employees = employeeData?.employees || [];
  const counts = useMemo(() => tasks.reduce((result, task) => {
    result[task.status] = (result[task.status] || 0) + 1;
    return result;
  }, {}), [tasks]);
  const tasksByProject = useMemo(() => groupTasks(tasks, 'project_id'), [tasks]);
  const tasksByEmployee = useMemo(() => groupTasks(
    tasks.filter((task) => task.assignee_id != null),
    'assignee_id',
  ), [tasks]);
  const completed = counts.done || 0;
  const pending = counts.todo || 0;
  const percent = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  const loading = projectsLoading || tasksLoading || (isAdmin && employeesLoading);
  const dataError = projectsError || tasksError;

  return (
    <main className="db-page space-y-6">
      <header>
        <p className="db-eyebrow mb-2">Workspace metrics</p>
        <h1 className="db-page-title">Analytics</h1>
        <p className="mt-2 text-[13px] text-ink-600 dark:text-ink-400">
          Statistics calculated from the projects and tasks you are authorized to view.
        </p>
      </header>

      {(dataError || employeesError) && (
        <p role="alert" className="db-card p-4 text-[13px] text-danger">
          Could not load analytics: {(dataError || employeesError).message}
        </p>
      )}
      {loading ? (
        <div role="status" className="db-card p-8 text-center text-[13px] text-ink-400">
          Loading analytics…
        </div>
      ) : dataError ? null : (
        <>
          <section aria-label="Task statistics" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <Metric label="Total tasks" value={tasks.length} detail="Authorized tasks" />
            <Metric label="Completed" value={completed} detail="Status: done" tone="success" />
            <Metric label="Pending" value={pending} detail="Status: to do" tone="accent" />
            <Metric label="Blocked" value={counts.blocked || 0} detail="Needs attention" tone="danger" />
            <Metric label="Completion" value={`${percent}%`} detail="Completed / total" tone="accent" />
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <section className="db-card overflow-hidden">
              <PanelTitle title="Project completion" detail={`${projects.length} projects`} />
              {projects.length ? (
                <ul className="divide-y divide-ink-100 dark:divide-white/10">
                  {projects.map((project) => {
                    const projectTasks = tasksByProject.get(String(project.id)) || [];
                    const done = projectTasks.filter((task) => task.status === 'done').length;
                    const projectPercent = projectTasks.length
                      ? Math.round((done / projectTasks.length) * 100)
                      : 0;
                    return (
                      <li key={project.id} className="px-4 py-4 sm:px-5">
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <span className="truncate text-[13px] font-medium">{project.name}</span>
                          <span className="shrink-0 text-[11px] text-ink-400">
                            {done}/{projectTasks.length} · {projectPercent}%
                          </span>
                        </div>
                        <div
                          className="h-1.5 overflow-hidden rounded-full bg-ink-100 dark:bg-white/10"
                          role="progressbar"
                          aria-label={`${project.name} completion`}
                          aria-valuenow={projectPercent}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <div className="h-full rounded-full bg-accent" style={{ width: `${projectPercent}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <EmptyState message="No projects are available." />
              )}
            </section>

            {isAdmin && (
              <section className="db-card overflow-hidden">
                <PanelTitle title="Employee workload" detail={`${employees.length} employees`} />
                {employees.length ? (
                  <ul className="divide-y divide-ink-100 dark:divide-white/10">
                    {employees.map((employee) => {
                      const assigned = tasksByEmployee.get(String(employee.id)) || [];
                      const active = assigned.filter((task) => task.status !== 'done').length;
                      const activeShare = assigned.length
                        ? Math.round((active / assigned.length) * 100)
                        : 0;
                      return (
                        <li key={employee.id} className="flex items-center gap-3 px-4 py-4 sm:px-5">
                          <Avatar name={employee.name} username={employee.username} size={34} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium">{employee.name}</span>
                            <span className="mt-1.5 block h-1.5 max-w-48 overflow-hidden rounded-full bg-ink-100 dark:bg-white/10">
                              <span className="block h-full rounded-full bg-accent" style={{ width: `${activeShare}%` }} />
                            </span>
                          </span>
                          <span className="shrink-0 text-[11px] text-ink-400">
                            {active} active · {assigned.length} total
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <EmptyState message={employeesError ? 'Employee workload unavailable.' : 'No employees are available.'} />
                )}
              </section>
            )}
          </section>
        </>
      )}
    </main>
  );
}

function groupTasks(tasks, field) {
  const groups = new Map();
  for (const task of tasks) {
    const key = String(task[field]);
    const current = groups.get(key) || [];
    current.push(task);
    groups.set(key, current);
  }
  return groups;
}

function Metric({ label, value, detail, tone = 'default' }) {
  const tones = {
    default: 'text-ink-950 dark:text-white',
    success: 'text-success dark:text-emerald-300',
    accent: 'text-accent',
    danger: 'text-danger dark:text-rose-300',
  };
  return (
    <div className="db-card p-4 sm:p-5">
      <p className="text-[12px] font-medium text-ink-600 dark:text-ink-400">{label}</p>
      <p className={`mt-3 text-[28px] font-semibold leading-none tracking-[-0.04em] ${tones[tone]}`}>
        {value}
      </p>
      <p className="mt-2 text-[11px] text-ink-400">{detail}</p>
    </div>
  );
}

function PanelTitle({ title, detail }) {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-ink-100 px-4 py-3.5 dark:border-white/10 sm:px-5">
      <h2 className="db-panel-title">{title}</h2>
      <span className="text-[11px] text-ink-400">{detail}</span>
    </header>
  );
}

function EmptyState({ message }) {
  return <p className="px-5 py-10 text-center text-[12px] text-ink-400">{message}</p>;
}
