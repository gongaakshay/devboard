export function Input({ label, error, className = '', id, ...rest }) {
  const reactId = id || rest.name;
  const errorId = error && reactId ? `${reactId}-error` : undefined;
  return (
    <label htmlFor={reactId} className="block">
      {label && (
        <span className="block mb-1 text-[12px] font-medium text-ink-600 dark:text-ink-400">
          {label}
        </span>
      )}
      <input
        id={reactId}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={errorId}
        className={`db-input ${error ? 'border-danger focus:border-danger focus:ring-danger/15' : ''} ${className}`}
        {...rest}
      />
      {error && <span id={errorId} className="mt-1 block text-[12px] text-danger">{error}</span>}
    </label>
  );
}
