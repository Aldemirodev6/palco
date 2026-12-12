import { Download, Ticket, Wallet, ShoppingBag, CalendarDays } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '@/lib/api.js';
import { useFetch } from '@/lib/useFetch.js';
import { formatKz } from '@/lib/format.js';
import { Button } from '@/components/ui/Button.jsx';
import { EmptyState, QueryState } from '@/components/ui/Feedback.jsx';
import { Card, PageHeader } from '@/components/ui/Card.jsx';

export default function ReportsPage() {
  const { data, loading, error, reload } = useFetch(() => api.get('/reports/dashboard').then((r) => r.data), []);
  async function download() {
    const { data: csv } = await api.get('/reports/sales.csv', { responseType: 'blob' });
    const url = URL.createObjectURL(csv);
    const link = document.createElement('a'); link.href = url; link.download = 'palco-vendas.csv'; link.click(); URL.revokeObjectURL(url);
  }
  const cards = data ? [
    { label: 'Receita', value: formatKz(data.totals.revenueKz), Icon: Wallet },
    { label: 'Pedidos pagos', value: data.totals.orders, Icon: ShoppingBag },
    { label: 'Ingressos emitidos', value: data.totals.tickets, Icon: Ticket },
    { label: 'Sessões no período', value: data.totals.sessions, Icon: CalendarDays },
  ] : [];
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><PageHeader title="Relatórios" description="Vendas, receita e ocupação dos últimos 30 dias." /><Button variant="secondary" onClick={download}><Download className="h-4 w-4" /> Exportar CSV</Button></div>
    <QueryState loading={loading} error={error} onRetry={reload}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(({ label, value, Icon }) => <Card key={label} className="p-4"><Icon className="h-5 w-5 text-accent-fg" /><p className="mt-3 text-sm text-muted">{label}</p><p className="text-2xl font-bold">{value}</p></Card>)}</div>
      <Card className="p-5"><h2 className="mb-4 text-lg font-bold">Receita por dia</h2>{data?.salesByDay.length ? <div className="h-72"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data.salesByDay}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" /><YAxis /><Tooltip formatter={(value) => formatKz(value)} /><Area type="monotone" dataKey="revenueKz" stroke="#7c3aed" fill="#7c3aed" fillOpacity={0.18} /></AreaChart></ResponsiveContainer></div> : <EmptyState title="Sem vendas neste período">As vendas aparecerão aqui quando houver pedidos pagos.</EmptyState>}</Card>
      <Card className="overflow-x-auto p-5"><h2 className="mb-4 text-lg font-bold">Próximas sessões no período</h2><table className="w-full text-left text-sm"><thead><tr className="border-b border-border text-muted"><th className="py-2">Evento</th><th>Data</th><th>Ingressos</th><th>Ocupação</th></tr></thead><tbody>{data?.sessions.map((session) => <tr key={session.id} className="border-b border-border"><td className="py-3 font-medium">{session.title}</td><td>{new Date(session.startsAt).toLocaleString()}</td><td>{session.ticketsSold}</td><td>{session.capacity ? `${Math.round(session.ticketsSold / session.capacity * 100)}%` : '—'}</td></tr>)}</tbody></table></Card>
    </QueryState>
  </div>;
}
