import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';

const tones = {
  info: { cls: 'border-accent/40 bg-accent/10', Icon: Info },
  error: { cls: 'border-danger/50 bg-danger/10', Icon: AlertCircle },
  success: { cls: 'border-success/50 bg-success/10', Icon: CheckCircle2 },
};

export function Alert({ tone = 'info', children, className = '' }) {
  const { cls, Icon } = tones[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex gap-3 rounded-lg border p-3.5 text-sm ${cls} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function Spinner({ label = 'A carregar…' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-muted" role="status">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-lg bg-border/60 ${className}`} aria-hidden="true" />;
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
      <h3 className="text-lg font-semibold">{title}</h3>
      {children && <p className="mx-auto mt-2 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

const toneBadge = {
  neutral: 'bg-border/70 text-text',
  success: 'bg-success/15 text-success',
  warning: 'bg-vip/20 text-vip',
  danger: 'bg-danger/15 text-danger',
  accent: 'bg-accent/15 text-accent-fg',
};
export function Badge({ tone = 'neutral', children, className = '' }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${toneBadge[tone]} ${className}`}>
      {children}
    </span>
  );
}

/** Mostra spinner, erro ou conteúdo conforme o estado de um useFetch. */
export function QueryState({ loading, error, onRetry, children }) {
  if (loading) return <Spinner />;
  if (error) {
    return (
      <Alert tone="error">
        Não foi possível carregar os dados.{' '}
        {onRetry && (
          <button type="button" onClick={onRetry} className="font-semibold underline">
            Tentar novamente
          </button>
        )}
      </Alert>
    );
  }
  return children;
}
