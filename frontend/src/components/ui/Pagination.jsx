import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Pagination({ page, pageSize, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const btn = 'inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-border hover:bg-surface disabled:opacity-40';
  return (
    <nav aria-label="Paginação" className="mt-6 flex items-center justify-center gap-3 text-sm">
      <button type="button" className={btn} onClick={() => onChange(page - 1)} disabled={page <= 1} aria-label="Página anterior">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <span>
        Página {page} de {pages}
      </span>
      <button type="button" className={btn} onClick={() => onChange(page + 1)} disabled={page >= pages} aria-label="Página seguinte">
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
