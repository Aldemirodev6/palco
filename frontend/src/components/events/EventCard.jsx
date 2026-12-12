import { Link } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import { Badge } from '@/components/ui/Feedback.jsx';
import { formatDateTime, formatKz } from '@/lib/format.js';
import { Poster } from './Poster.jsx';

export function EventCard({ event }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-border bg-surface transition-shadow hover:shadow-lg">
      <div className="relative">
        <Poster title={event.title} url={event.posterUrl} className="h-48 w-full" />
        {event.category && <Badge tone="neutral" className="absolute left-3 top-3 !bg-bg/90">{event.category.name}</Badge>}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="text-lg font-bold leading-snug">{event.title}</h3>
        <p className="text-sm text-muted">{event.company.name}</p>
        <p className="flex items-center gap-2 text-sm text-muted">
          <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
          {formatDateTime(event.nextSessionAt)}
        </p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <p className="text-sm">
            {event.fromPriceKz !== null ? (
              <>
                Desde <strong className="font-display text-lg">{formatKz(event.fromPriceKz)}</strong>
              </>
            ) : (
              <span className="text-muted">Preço por anunciar</span>
            )}
          </p>
          <Link
            to={`/espetaculos/${event.id}`}
            className="inline-flex min-h-[40px] items-center rounded-full bg-accent px-4 text-sm font-semibold text-white hover:bg-accent/90"
            aria-label={`Ver ${event.title}`}
          >
            Ver detalhes
          </Link>
        </div>
      </div>
    </article>
  );
}
