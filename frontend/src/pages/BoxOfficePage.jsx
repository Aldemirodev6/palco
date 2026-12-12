import { useMemo, useState } from 'react';
import { api, getErrorMessage } from '@/lib/api.js';
import { useFetch } from '@/lib/useFetch.js';
import { formatKz } from '@/lib/format.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { Button } from '@/components/ui/Button.jsx';
import { Alert, QueryState } from '@/components/ui/Feedback.jsx';
import { Card, PageHeader } from '@/components/ui/Card.jsx';
import { SeatMap } from '@/components/events/SeatMap.jsx';

export default function BoxOfficePage() {
  const [refresh, setRefresh] = useState(0);
  const { data: registerData, loading, error, reload } = useFetch(() => api.get('/box-office/current').then((r) => r.data), [refresh]);
  const { data: eventData } = useFetch(() => api.get('/events', { params: { pageSize: 100 } }).then((r) => r.data), []);
  const { user } = useAuth();
  const { data: companies } = useFetch(() => user?.role === 'ADMIN' ? api.get('/companies').then((r) => r.data.companies) : Promise.resolve([]), [user?.role]);
  const [eventId, setEventId] = useState('');
  const { data: sessionData } = useFetch(() => eventId ? api.get(`/events/${eventId}/sessions`).then((r) => r.data.sessions) : Promise.resolve([]), [eventId]);
  const [sessionId, setSessionId] = useState('');
  const { data: map } = useFetch(() => sessionId ? api.get(`/catalog/sessions/${sessionId}/seats`).then((r) => r.data) : Promise.resolve(null), [sessionId]);
  const session = sessionData?.find((item) => item.id === sessionId);
  const tier = session?.priceTiers.find((item) => item.id === session.priceTiers[0]?.id);
  const [selected, setSelected] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [method, setMethod] = useState('CASH');
  const [counted, setCounted] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const price = useMemo(() => tier?.priceKz ?? 0, [tier]);
  const register = registerData?.register;

  async function action(path, body = {}) {
    setMessage(''); setBusy(true);
    try { await api.post(path, body); setRefresh((v) => v + 1); await reload(); }
    catch (err) { setMessage(getErrorMessage(err)); }
    finally { setBusy(false); }
  }

  async function sell() {
    if (!sessionId || !tier) { setMessage('Escolha uma sessão com preços ativos.'); return; }
    const qty = map?.numberedSeats ? selected.length : quantity;
    if (qty < 1) { setMessage('Selecione lugares para vender.'); return; }
    setBusy(true); setMessage('');
    try {
      const { data } = await api.post('/box-office/sales', { sessionId, method, items: [{ priceTierId: tier.id, quantity: qty, ...(map?.numberedSeats ? { seatIds: selected } : {}) }] });
      setMessage(`Venda ${data.order.code} registada. ${data.tickets.length} ingresso(s) emitido(s).`);
      setSelected([]); await reload(); setRefresh((v) => v + 1);
    } catch (err) { setMessage(getErrorMessage(err)); }
    finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-3xl space-y-5">
    <PageHeader title="Bilheteira e caixa" description="Abra o caixa, registe vendas presenciais e feche o turno." />
    <QueryState loading={loading} error={error} onRetry={reload}>
      {!register ? <Card className="space-y-4 p-5"><h2 className="text-lg font-bold">Abrir caixa</h2>{user?.role === 'ADMIN' && <label className="block text-sm">Companhia<select id="registerCompany" defaultValue="" className="mt-1 min-h-11 w-full rounded-lg border border-border bg-bg px-3"><option value="">Escolher companhia…</option>{companies?.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>}<label className="block text-sm">Fundo inicial (Kz)<input id="openingFloat" type="number" min="0" defaultValue="0" className="mt-1 min-h-11 w-full rounded-lg border border-border bg-bg px-3" /></label><Button disabled={busy} onClick={() => action('/box-office/open', { openingFloatKz: Number(document.querySelector('#openingFloat').value), ...(user?.role === 'ADMIN' ? { requestedCompanyId: document.querySelector('#registerCompany').value || undefined } : {}) })}>Abrir caixa</Button></Card> : <>
        <Card className="flex flex-wrap items-center justify-between gap-3 p-5"><div><h2 className="font-bold">Caixa aberta</h2><p className="text-sm text-muted">Fundo inicial: {formatKz(register.openingFloatKz)}</p></div><div className="flex gap-2"><input aria-label="Valor contado no fecho" type="number" min="0" value={counted} onChange={(e) => setCounted(e.target.value)} placeholder="Total contado" className="min-h-11 w-36 rounded-lg border border-border bg-bg px-3" /><Button variant="secondary" disabled={busy || counted === ''} onClick={() => action(`/box-office/${register.id}/close`, { countedKz: Number(counted) })}>Fechar caixa</Button></div></Card>
        <Card className="space-y-4 p-5"><h2 className="text-lg font-bold">Registar venda</h2>
          <label className="block text-sm">Evento<select value={eventId} onChange={(e) => { setEventId(e.target.value); setSessionId(''); setSelected([]); }} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-bg px-3"><option value="">Escolher evento…</option>{eventData?.items?.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}</select></label>
          <label className="block text-sm">Sessão<select value={sessionId} onChange={(e) => { setSessionId(e.target.value); setSelected([]); }} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-bg px-3"><option value="">Escolher sessão…</option>{sessionData?.map((item) => <option key={item.id} value={item.id}>{new Date(item.startsAt).toLocaleString()} · {item.room.name}</option>)}</select></label>
          {tier && <><p className="text-sm">{tier.name} · {formatKz(price)}</p>{map?.numberedSeats ? <SeatMap seats={map.seats} selectedIds={selected} onToggle={(seat) => setSelected((ids) => ids.includes(seat.id) ? ids.filter((id) => id !== seat.id) : ids.length < 8 && seat.type === tier.seatType ? [...ids, seat.id] : ids)} /> : <label className="block text-sm">Quantidade<input type="number" min="1" max="8" value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(8, Number(e.target.value))))} className="ml-3 min-h-11 w-24 rounded-lg border border-border bg-bg px-3" /></label>}
            <label className="block text-sm">Pagamento<select value={method} onChange={(e) => setMethod(e.target.value)} className="ml-3 min-h-11 rounded-lg border border-border bg-bg px-3"><option value="CASH">Numerário</option><option value="POS_TERMINAL">POS</option></select></label>
            <p className="font-semibold">Total: {formatKz(price * (map?.numberedSeats ? selected.length : quantity))}</p><Button disabled={busy} onClick={sell}>Registar venda</Button>
          </>}
        </Card>
      </>}
    </QueryState>
    {message && <Alert tone={message.startsWith('Venda ') ? 'success' : 'error'}>{message}</Alert>}
  </div>;
}
