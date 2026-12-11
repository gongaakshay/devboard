import { TaskCard } from './TaskCard';

export function TaskList({
  tasks = [],
  employees = [],
  onStatusChange,
  onAssigneeChange,
}) {
  if (!tasks.length) {
    return (
      <div className="db-card px-4 py-10 text-center text-[13px] text-ink-400">
        No tasks to show.
      </div>
    );
  }
  return (
    <div className="grid gap-2">
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          assigneeName={employees.find((employee) => employee.id === task.assignee_id)?.name}
          employees={employees}
          onStatusChange={onStatusChange}
          onAssigneeChange={onAssigneeChange}
        />
      ))}
    </div>
  );
}
