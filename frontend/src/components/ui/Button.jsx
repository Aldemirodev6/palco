import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

const base =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50';
const variants = {
  primary: 'bg-accent text-white hover:bg-accent/90',
  secondary: 'border border-border bg-transparent text-text hover:bg-surface',
  ghost: 'text-muted hover:bg-surface hover:text-text',
  danger: 'bg-danger text-white hover:bg-danger/90',
};
const sizes = { md: '', sm: '!min-h-[36px] !px-4' };

export const buttonClass = (variant = 'primary', size = 'md', extra = '') =>
  `${base} ${variants[variant]} ${sizes[size]} ${extra}`.trim();

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading = false, className = '', type = 'button', disabled, children, ...props },
  ref,
) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} className={buttonClass(variant, size, className)} {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
});

export function ButtonLink({ to, variant = 'primary', size = 'md', className = '', ...props }) {
  return <Link to={to} className={buttonClass(variant, size, className)} {...props} />;
}
