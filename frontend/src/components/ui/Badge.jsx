const STATUS_STYLES = {
  done:        { bg: 'bg-success-bg dark:bg-emerald-500/10', fg: 'text-[#136B4B] dark:text-emerald-300', label: 'done' },
  in_progress: { bg: 'bg-accent-subtle dark:bg-accent/15', fg: 'text-accent-muted dark:text-accent', label: 'in progress' },
  blocked:     { bg: 'bg-danger-bg dark:bg-rose-500/10', fg: 'text-[#A32D2D] dark:text-rose-300', label: 'blocked' },
  todo:        { bg: 'bg-ink-50 dark:bg-white/5', fg: 'text-ink-600 dark:text-ink-400', label: 'todo' },
  overdue:     { bg: 'bg-warning-bg dark:bg-amber-500/10', fg: 'text-[#854F0B] dark:text-amber-300', label: 'overdue' },
};

const PRIORITY_STYLES = {
  high:   { bg: 'bg-danger-bg dark:bg-rose-500/10', fg: 'text-[#A32D2D] dark:text-rose-300', label: 'high' },
  medium: { bg: 'bg-warning-bg dark:bg-amber-500/10', fg: 'text-[#854F0B] dark:text-amber-300', label: 'medium' },
  low:    { bg: 'bg-ink-50 dark:bg-white/5', fg: 'text-ink-600 dark:text-ink-400', label: 'low' },
};

export function StatusBadge({ status }) {
  const s = STATUS_STYLES[status] || STATUS_STYLES.todo;
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-medium ${s.bg} ${s.fg}`}>
      {s.label}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const s = PRIORITY_STYLES[priority] || PRIORITY_STYLES.medium;
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-medium ${s.bg} ${s.fg}`}>
      {s.label}
    </span>
  );
}
