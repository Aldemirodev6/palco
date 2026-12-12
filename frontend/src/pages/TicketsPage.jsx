import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '@/lib/api.js';
import { useFetch } from '@/lib/useFetch.js';
import { formatDateTime, formatKz } from '@/lib/format.js';
import { Alert, EmptyState, QueryState } from '@/components/ui/Feedback.jsx';
import { Card, PageHeader } from '@/components/ui/Card.jsx';

export default function TicketsPage() {
  const { data, loading, error, reload } = useFetch(() => api.get('/payments/tickets').then((r) => r.data.tickets), []);
  const [open, setOpen] = useState(null);
  return <div className="mx-auto max-w-4xl space-y-5">
    <PageHeader title="Os meus ingressos" description="Apresente o código QR à entrada do espetáculo." />
    <QueryState loading={loading} error={error} onRetry={reload}>
      {!data?.length ? <EmptyState title="Ainda não tem ingressos">Os ingressos comprados aparecem aqui depois da confirmação do pagamento.</EmptyState> : <div className="grid gap-4 sm:grid-cols-2">
        {data.map((ticket) => <Card key={ticket.id} className="p-5">
          <h2 className="text-lg font-bold">{ticket.session.event.title}</h2>
          <p className="mt-1 text-sm text-muted">{formatDateTime(ticket.session.startsAt)}</p>
          <p className="mt-3 text-sm">{ticket.priceTier.name}{ticket.seat ? ` · Fila ${ticket.seat.row}, lugar ${ticket.seat.number}` : ''}</p>
          <p className="mt-1 text-xs text-muted">{ticket.status === 'USED' ? 'Já utilizado' : ticket.status === 'CANCELLED' ? 'Cancelado' : 'Válido'} · {formatKz(ticket.orderItem.unitPriceKz)}</p>
          <button type="button" onClick={() => setOpen(open === ticket.id ? null : ticket.id)} className="mt-4 min-h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-white">{open === ticket.id ? 'Ocultar QR' : 'Mostrar QR'}</button>
          {open === ticket.id && <div className="mt-4 grid justify-items-center gap-2 rounded-xl bg-white p-4"><QRCodeSVG value={ticket.qrToken} size={220} level="M" /><code className="text-xs text-black">{ticket.code}</code></div>}
        </Card>)}
      </div>}
    </QueryState>
  </div>;
}
