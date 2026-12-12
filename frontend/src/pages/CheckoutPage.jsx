import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { QrCode, Ticket } from 'lucide-react';
import { api, getErrorMessage } from '@/lib/api.js';
import { useFetch } from '@/lib/useFetch.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { formatDateTime, formatKz } from '@/lib/format.js';
import { Button, ButtonLink } from '@/components/ui/Button.jsx';
import { Alert, QueryState } from '@/components/ui/Feedback.jsx';
import { Card, PageHeader } from '@/components/ui/Card.jsx';
import { SeatMap } from '@/components/events/SeatMap.jsx';

export default function CheckoutPage() {
  const { eventId, sessionId } = useParams();
  const navigate = useNavigate();
  const { status, user } = useAuth();
  const { data: event, loading, error } = useFetch(() => api.get(`/catalog/events/${eventId}`).then((r) => r.data.event), [eventId]);
  const { data: seatMap, reload } = useFetch(() => api.get(`/catalog/sessions/${sessionId}/seats`).then((r) => r.data), [sessionId]);
  const session = event?.sessions.find((item) => item.id === sessionId);
  const [tierId, setTierId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [selected, setSelected] = useState([]);
  const [promotionCode, setPromotionCode] = useState('');
  const [method, setMethod] = useState('MULTICAIXA_EXPRESS');
  const [phoneNumber, setPhoneNumber] = useState(user?.phone ?? '');
  const [pending, setPending] = useState(null);
  const { data: paymentStatus, reload: reloadPayment } = useFetch(
    () => pending ? api.get(`/payments/${pending.id}/status`).then((r) => r.data) : Promise.resolve(null),
    [pending?.id],
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const tier = session?.priceTiers.find((item) => item.id === tierId) ?? session?.priceTiers.find((item) => item.purchasable);
  const total = (tier?.priceKz ?? 0) * (seatMap?.numberedSeats ? selected.length : quantity);
  const currentSelection = tier?.id === tierId ? tierId : (tier?.id ?? '');
  const freeSeats = useMemo(() => seatMap?.seats.filter((seat) => seat.status === 'AVAILABLE' && (!tier?.seatType || seat.type === tier.seatType)).length ?? 0, [seatMap, tier]);

  async function buy() {
    setMessage('');
    if (status !== 'authenticated') { navigate('/entrar'); return; }
    if (!tier?.purchasable) { setMessage('Este escalão já não está disponível. Atualize a página.'); return; }
    if (seatMap?.numberedSeats && selected.length < 1) { setMessage('Selecione pelo menos um lugar.'); return; }
    setBusy(true);
    try {
      const items = seatMap?.numberedSeats
        ? [{ priceTierId: tier.id, seatIds: selected }]
        : [{ priceTierId: tier.id, quantity }];
      const { data: result } = await api.post('/orders', { sessionId, items, promotionCode: promotionCode.trim() || undefined, customerName: user.name, customerEmail: user.email });
      const { data: payment } = await api.post('/payments', { orderId: result.order.id, method, phoneNumber: phoneNumber.trim() || undefined });
      if (payment.sandbox) {
        await api.post(`/payments/${payment.payment.id}/sandbox-confirm`);
        navigate('/conta/bilhetes', { state: { purchased: true } });
      } else {
        setPending({ id: payment.payment.id, reference: payment.payment.reference, dueDate: payment.dueDate, method });
      }
    } catch (err) {
      setMessage(getErrorMessage(err, 'Não foi possível concluir a compra.'));
      await reload();
    } finally { setBusy(false); }
  }

  return <QueryState loading={loading} error={error}>
    {event && session && <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Comprar ingressos" description={`${event.title} · ${formatDateTime(session.startsAt)}`} />
      {session.onSale ? <>
        <Card className="space-y-4 p-5">
          <label className="block text-sm font-medium" htmlFor="price-tier">Tipo de ingresso</label>
          <select id="price-tier" className="min-h-11 w-full rounded-lg border border-border bg-bg px-3" value={currentSelection} onChange={(e) => { setTierId(e.target.value); setSelected([]); }}>
            {session.priceTiers.filter((item) => item.purchasable).map((item) => <option key={item.id} value={item.id}>{item.name} · {formatKz(item.priceKz)}</option>)}
          </select>
          {seatMap?.numberedSeats ? <>
            <p className="text-sm text-muted">Escolha até 8 lugares livres do tipo correspondente. {freeSeats} disponíveis.</p>
            <SeatMap seats={seatMap.seats.map((seat) => ({ ...seat, status: tier?.seatType && seat.type !== tier.seatType ? 'SOLD' : seat.status }))} selectedIds={selected} onToggle={(seat) => setSelected((ids) => ids.includes(seat.id) ? ids.filter((id) => id !== seat.id) : ids.length < 8 ? [...ids, seat.id] : ids)} />
          </> : <label className="block text-sm font-medium" htmlFor="quantity">Quantidade
            <input id="quantity" type="number" min="1" max="8" value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(8, Number(e.target.value))))} className="ml-3 min-h-11 w-24 rounded-lg border border-border bg-bg px-3" />
            <span className="ml-3 text-muted">{seatMap?.remaining ?? session.remaining} lugares disponíveis</span>
          </label>}
          <label className="block text-sm font-medium" htmlFor="payment-method">Método de pagamento</label>
          <select id="payment-method" value={method} onChange={(e) => setMethod(e.target.value)} className="min-h-11 w-full rounded-lg border border-border bg-bg px-3">
            <option value="MULTICAIXA_EXPRESS">Multicaixa Express</option><option value="REFERENCE">Pagamento por referência</option><option value="BANK_TRANSFER">Transferência (sandbox local)</option>
          </select>
          {method === 'MULTICAIXA_EXPRESS' && <label className="block text-sm font-medium" htmlFor="phone">Telefone Multicaixa Express<input id="phone" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-bg px-3" placeholder="923 000 000" /></label>}
          <label className="block text-sm" htmlFor="promotion">Código promocional (opcional)</label>
          <input id="promotion" value={promotionCode} onChange={(e) => setPromotionCode(e.target.value)} className="min-h-11 w-full rounded-lg border border-border bg-bg px-3" />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-lg font-bold">Subtotal: {formatKz(total)}</p>
          <Button onClick={buy} loading={busy} disabled={Boolean(pending && paymentStatus?.status === 'INITIATED')}><Ticket className="h-4 w-4" /> Continuar para pagamento</Button>
          </div>
          {message && <Alert tone="error">{message}</Alert>}
          <p className="flex items-center gap-2 text-xs text-muted"><QrCode className="h-4 w-4" /> Em sandbox, a confirmação é simulada. Com AppyPay, os ingressos são emitidos após o webhook confirmar o pagamento.</p>
        </Card>
        {pending && <Card className="space-y-3 p-5"><h2 className="font-bold">Pagamento iniciado</h2>{pending.reference && <p>Entidade e referência: <strong className="font-mono">{pending.reference}</strong></p>}<p className="text-sm text-muted">{pending.method === 'MULTICAIXA_EXPRESS' ? 'Aprove o pedido no telemóvel associado ao Multicaixa Express.' : 'Pague usando a entidade e a referência acima.'}</p><p className="text-sm">Estado: <strong>{paymentStatus?.status === 'CONFIRMED' ? 'confirmado' : paymentStatus?.status === 'FAILED' ? 'falhou' : 'à espera de confirmação'}</strong></p><Button variant="secondary" onClick={reloadPayment}>Atualizar estado</Button>{paymentStatus?.orderStatus === 'ISSUED' && <ButtonLink to="/conta/bilhetes">Ver ingressos</ButtonLink>}{pending.dueDate && <p className="text-xs text-muted">Expira em {new Date(pending.dueDate).toLocaleString()}</p>}</Card>}
      </> : <Alert tone="info">As vendas desta sessão estão fechadas.</Alert>}
      <Link to={`/espetaculos/${eventId}`} className="text-sm text-muted hover:text-text">Voltar ao espetáculo</Link>
    </div>}
  </QueryState>;
}
