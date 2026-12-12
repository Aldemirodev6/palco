import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api.js';
import { useFetch } from '@/lib/useFetch.js';
import { formatDateTime, formatKz, bpsToPercent } from '@/lib/format.js';
import { SEAT_TYPE_LABEL } from '@/lib/labels.js';
import { Alert, Badge, EmptyState, QueryState, Spinner } from '@/components/ui/Feedback.jsx';
import { Button, ButtonLink } from '@/components/ui/Button.jsx';
import { Card } from '@/components/ui/Card.jsx';
import { Poster } from '@/components/events/Poster.jsx';
import { SeatMap } from '@/components/events/SeatMap.jsx';

function SeatAvailability({ sessionId }) {
  const { data, loading, error, reload } = useFetch(() => api.get(`/catalog/sessions/${sessionId}/seats`).then((r) => r.data), [sessionId]);

  // Disponibilidade em tempo quase real: atualiza a cada 30 s enquanto a página está aberta.
  useEffect(() => {
    const id = setInterval(reload, 30_000);
    return () => clearInterval(id);
  }, [reload]);

  if (loading && !data) return <Spinner label="A carregar lugares…" />;
  if (error) return <Alert tone="error">Não foi possível carregar o mapa de lugares.</Alert>;
  if (!data.numberedSeats) {
    return <p className="text-sm">Lotação livre — restam <strong>{data.remaining}</strong> lugares.</p>;
  }
  const free = data.seats.filter((s) => s.status === 'AVAILABLE').length;
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          <strong className="text-text">{free}</strong> de {data.seats.length} lugares livres
        </p>
        <Button variant="ghost" size="sm" onClick={reload}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Atualizar
        </Button>
      </div>
      <SeatMap seats={data.seats} />
    </div>
  );
}

export default function EventPage() {
  const { id } = useParams();
  const { data: event, loading, error, reload } = useFetch(() => api.get(`/catalog/events/${id}`).then((r) => r.data.event), [id]);
  const [selected, setSelected] = useState(null);

  const sessions = event?.sessions ?? [];
  const session = sessions.find((s) => s.id === selected) ?? sessions[0];

  if (error?.response?.status === 404) {
    return (
      <EmptyState title="Espetáculo não encontrado" action={<ButtonLink to="/">Ver espetáculos</ButtonLink>}>
        Pode já não estar disponível.
      </EmptyState>
    );
  }

  return (
    <QueryState loading={loading} error={error} onRetry={reload}>
      {event && (
        <div>
          <Link to="/" className="mb-4 inline-flex items-center gap-2 text-sm text-muted hover:text-text">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Todos os espetáculos
          </Link>
          <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
            <Poster title={event.title} url={event.posterUrl} className="aspect-[3/4] w-full rounded-xl" />
            <div>
              {event.category && <Badge tone="accent">{event.category.name}</Badge>}
              <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{event.title}</h1>
              <p className="mt-1 text-muted">{event.company.name}</p>
              {event.synopsis && <p className="mt-4 whitespace-pre-line leading-relaxed">{event.synopsis}</p>}
            </div>
          </div>

          <section className="mt-10" aria-labelledby="sessoes">
            <h2 id="sessoes" className="mb-4 text-2xl font-bold">
              Sessões
            </h2>
            {sessions.length === 0 ? (
              <EmptyState title="Sem sessões futuras">Não há sessões agendadas neste momento.</EmptyState>
            ) : (
              <>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Escolher sessão">
                  {sessions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={s.id === session.id}
                      onClick={() => setSelected(s.id)}
                      className={`min-h-[44px] rounded-full border px-4 text-sm font-medium ${
                        s.id === session.id ? 'border-accent bg-accent text-white' : 'border-border hover:bg-surface'
                      }`}
                    >
                      {formatDateTime(s.startsAt)}
                    </button>
                  ))}
                </div>

                <Card className="mt-5 p-5">
                  <p className="flex items-start gap-2 text-sm">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                    <span>
                      <strong>{session.venue.name}</strong> · {session.room.name}
                      {(session.venue.address || session.venue.city) && (
                        <span className="text-muted"> — {[session.venue.address, session.venue.city].filter(Boolean).join(', ')}</span>
                      )}
                    </span>
                  </p>

                  {!session.onSale && (
                    <Alert tone="info" className="mt-4">
                      As vendas desta sessão não estão abertas neste momento.
                    </Alert>
                  )}

                  <h3 className="mb-2 mt-6 text-lg font-bold">Preços</h3>
                  <ul className="divide-y divide-border">
                    {session.priceTiers.map((t) => (
                      <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{t.name}</span>
                          {t.seatType && <Badge tone={t.seatType === 'VIP' ? 'warning' : 'neutral'}>{SEAT_TYPE_LABEL[t.seatType]}</Badge>}
                          {t.isPresale && <Badge tone="accent">Pré-venda</Badge>}
                          {!t.purchasable && <Badge tone="neutral">Indisponível</Badge>}
                        </span>
                        <strong className="font-display text-lg">{formatKz(t.priceKz)}</strong>
                      </li>
                    ))}
                  </ul>
                  {session.serviceFeeBps > 0 && (
                    <p className="mt-2 text-xs text-muted">Acresce taxa de serviço de {bpsToPercent(session.serviceFeeBps)}.</p>
                  )}

                  <h3 className="mb-3 mt-8 text-lg font-bold">Disponibilidade</h3>
                  <SeatAvailability sessionId={session.id} />
                  {session.onSale && <ButtonLink className="mt-6" to={`/checkout/${event.id}/${session.id}`}>Comprar ingressos</ButtonLink>}
                </Card>
              </>
            )}
          </section>
        </div>
      )}
    </QueryState>
  );
}
