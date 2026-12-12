import { forwardRef, useId } from 'react';

const control =
  'block w-full min-h-[44px] rounded-lg border bg-bg px-3.5 text-sm text-text placeholder:text-muted/70 disabled:opacity-60';

function Shell({ id, label, error, hint, className, children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const aria = (id, error, hint) => ({
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error ? `${id}-err` : hint ? `${id}-hint` : undefined,
});
const border = (error) => (error ? 'border-danger' : 'border-border');

export const Input = forwardRef(function Input({ label, error, hint, className = '', ...props }, ref) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <input id={id} ref={ref} className={`${control} ${border(error)}`} {...aria(id, error, hint)} {...props} />
    </Shell>
  );
});

export const Textarea = forwardRef(function Textarea({ label, error, hint, className = '', rows = 4, ...props }, ref) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <textarea id={id} ref={ref} rows={rows} className={`${control} py-2.5 ${border(error)}`} {...aria(id, error, hint)} {...props} />
    </Shell>
  );
});

export const Select = forwardRef(function Select({ label, error, hint, className = '', children, ...props }, ref) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <select id={id} ref={ref} className={`${control} ${border(error)}`} {...aria(id, error, hint)} {...props}>
        {children}
      </select>
    </Shell>
  );
});

export const Checkbox = forwardRef(function Checkbox({ label, className = '', ...props }, ref) {
  const id = useId();
  return (
    <div className={`flex min-h-[44px] items-center gap-2 ${className}`}>
      <input id={id} ref={ref} type="checkbox" className="h-4 w-4 accent-[rgb(var(--accent))]" {...props} />
      <label htmlFor={id} className="text-sm">
        {label}
      </label>
    </div>
  );
});
