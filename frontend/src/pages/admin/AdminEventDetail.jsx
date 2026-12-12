import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, getErrorMessage } from '@/lib/api.js';
import { useFetch } from '@/lib/useFetch.js';
import { bpsToPercent, formatDateTime, formatKz, fromLocalInput, toLocalInput } from '@/lib/format.js';
import { EVENT_ACTIONS, EVENT_STATUS, SEAT_TYPE_LABEL, SESSION_STATUS } from '@/lib/labels.js';
import { intField } from '@/lib/schemas.js';
import { Button } from '@/components/ui/Button.jsx';
import { Checkbox, Input, Select, Textarea } from '@/components/ui/Field.jsx';
import { Alert, Badge, EmptyState, QueryState } from '@/components/ui/Feedback.jsx';
import { Card } from '@/components/ui/Card.jsx';
import { ConfirmModal, Modal } from '@/components/ui/Modal.jsx';
import { useToast } from '@/components/ui/Toast.jsx';
import { table, useRooms } from './shared.jsx';

// ───────── Dados do evento ─────────
const eventSchema = z.object({
  title: z.string().trim().min(2, 'Indique o título').max(150),
  synopsis: z.string().trim().max(5000),
  posterUrl: z.string().trim().refine((v) => v === '' || /^https?:\/\//.test(v), 'Indique um URL http(s)'),
  categoryId: z.string(),
  salesOpenAt: z.string(),
  salesCloseAt: z.string(),
});

function EventForm({ event, onSaved }) {
  const toast = useToast();
  const categories = useFetch(() => api.get('/catalog/categories').then((r) => r.data.categories), []);
  const locked = event.status === 'ARCHIVED';
  const { register, handleSubmit, formState: { errors, isSubmitting, isDirty } } = useForm({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      title: event.title,
      synopsis: event.synopsis ?? '',
      posterUrl: event.posterUrl ?? '',
      categoryId: event.categoryId ?? '',
      salesOpenAt: toLocalInput(event.salesOpenAt),
      salesCloseAt: toLocalInput(event.salesCloseAt),
    },
  });

  const onSubmit = async (v) => {
    try {
      await api.patch(`/events/${event.id}`, {
        title: v.title,
        synopsis: v.synopsis || null,
        posterUrl: v.posterUrl || null,
        categoryId: v.categoryId || null,
        salesOpenAt: fromLocalInput(v.salesOpenAt),
        salesCloseAt: fromLocalInput(v.salesCloseAt),
      });
      toast.success('Evento atualizado.');
      onSaved();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <Card className="p-6">
      <h2 className="text-lg font-bold">Dados do evento</h2>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-4 grid gap-4 sm:grid-cols-2">
        <Input className="sm:col-span-2" label="Título" disabled={locked} error={errors.title?.message} {...register('title')} />
        <Select label="Categoria" disabled={locked} {...register('categoryId')}>
          <option value="">Sem categoria</option>
          {categories.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <Input label="URL do cartaz" type="url" disabled={locked} error={errors.posterUrl?.message} {...register('posterUrl')} />
        <Textarea className="sm:col-span-2" label="Sinopse" disabled={locked} error={errors.synopsis?.message} {...register('synopsis')} />
        <Input label="Abertura das vendas" type="datetime-local" disabled={locked} hint="Vazio = vendas abertas assim que publicar." {...register('salesOpenAt')} />
        <Input label="Fecho das vendas" type="datetime-local" disabled={locked} {...register('salesCloseAt')} />
        {!locked && (
          <div className="sm:col-span-2">
            <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
              Guardar alterações
            </Button>
          </div>
        )}
      </form>
    </Card>
  );
}

// ───────── Sessões ─────────
const sessionSchema = z.object({
  roomId: z.string().min(1, 'Escolha a sala'),
  startsAt: z.string().min(1, 'Indique o início'),
  endsAt: z.string(),
  feePercent: z.coerce.number({ invalid_type_error: 'Indique um número' }).min(0, 'Mínimo 0').max(25, 'Máximo 25'),
  capacity: z.string(),
});

function SessionModal({ event, rooms, onClose, onSaved }) {
  const [error, setError] = useState('');
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(sessionSchema),
    defaultValues: { roomId: '', startsAt: '', endsAt: '', feePercent: 0, capacity: '' },
  });
  const room = rooms.find((r) => r.id === watch('roomId'));

  const onSubmit = async (v) => {
    setError('');
    try {
      await api.post(`/events/${event.id}/sessions`, {
        roomId: v.roomId,
        startsAt: fromLocalInput(v.startsAt),
        ...(v.endsAt ? { endsAt: fromLocalInput(v.endsAt) } : {}),
        serviceFeeBps: Math.round(v.feePercent * 100),
        ...(room && !room.hasNumberedSeats && v.capacity ? { capacity: Number(v.capacity) } : {}),
      });
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <Modal open onClose={onClose} title="Nova sessão">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <Select label="Sala" error={errors.roomId?.message} {...register('roomId')}>
          <option value="">Escolha a sala…</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label} ({r.capacity} lugares)
            </option>
          ))}
        </Select>
        {rooms.length === 0 && <Alert>Ainda não há salas. Crie primeiro um local e uma sala em “Locais e salas”.</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Início" type="datetime-local" error={errors.startsAt?.message} {...register('startsAt')} />
          <Input label="Fim (opcional)" type="datetime-local" {...register('endsAt')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Taxa de serviço (%)" type="number" step="0.1" min="0" max="25" error={errors.feePercent?.message} {...register('feePercent')} />
          {room && !room.hasNumberedSeats && (
            <Input label="Lotação desta sessão" type="number" min="1" max={room.capacity} hint={`Máximo ${room.capacity}. Vazio = lotação da sala.`} {...register('capacity')} />
          )}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={isSubmitting}>
            Criar sessão
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ───────── Preços ─────────
const tierSchema = z.object({
  name: z.string().trim().min(1, 'Indique o nome').max(80),
  seatType: z.string(),
  priceKz: intField(0, 10_000_000),
  isPresale: z.boolean(),
  availableFrom: z.string(),
  availableUntil: z.string(),
  quota: z.string(),
});

function TierModal({ session, onClose, onSaved }) {
  const numbered = session.room.hasNumberedSeats;
  const [error, setError] = useState('');
  const { register, handleSubmit, setError: setFieldError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(tierSchema),
    defaultValues: { name: '', seatType: '', priceKz: '', isPresale: false, availableFrom: '', availableUntil: '', quota: '' },
  });

  const onSubmit = async (v) => {
    setError('');
    if (numbered && !v.seatType) return setFieldError('seatType', { message: 'Escolha o tipo de lugar' });
    try {
      await api.post(`/sessions/${session.id}/price-tiers`, {
        name: v.name,
        priceKz: v.priceKz,
        isPresale: v.isPresale,
        ...(numbered ? { seatType: v.seatType } : {}),
        ...(v.availableFrom ? { availableFrom: fromLocalInput(v.availableFrom) } : {}),
        ...(v.availableUntil ? { availableUntil: fromLocalInput(v.availableUntil) } : {}),
        ...(v.quota ? { quota: Number(v.quota) } : {}),
      });
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <Modal open onClose={onClose} title="Novo preço">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <Input label="Nome" placeholder="Ex.: VIP, Normal, Pré-venda" error={errors.name?.message} {...register('name')} />
        <div className="grid gap-4 sm:grid-cols-2">
          {numbered && (
            <Select label="Tipo de lugar" error={errors.seatType?.message} {...register('seatType')}>
              <option value="">Escolha…</option>
              <option value="VIP">VIP</option>
              <option value="NORMAL">Normal</option>
            </Select>
          )}
          <Input label="Preço (Kz)" type="number" min="0" step="1" inputMode="numeric" error={errors.priceKz?.message} {...register('priceKz')} />
        </div>
        <Checkbox label="É uma pré-venda" {...register('isPresale')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Disponível a partir de" type="datetime-local" {...register('availableFrom')} />
          <Input label="Disponível até" type="datetime-local" {...register('availableUntil')} />
        </div>
        <Input label="Quota máxima (opcional)" type="number" min="1" max={session.capacity} hint={`Máximo ${session.capacity} (lotação da sessão).`} {...register('quota')} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={isSubmitting}>
            Guardar preço
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function SessionCard({ session, onChanged }) {
  const toast = useToast();
  const [confirm, setConfirm] = useState(null); // { kind, tier? }
  const [tierOpen, setTierOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async (fn, okMessage) => {
    setBusy(true);
    try {
      await fn();
      toast.success(okMessage);
      setConfirm(null);
      onChanged();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  };

  const confirmText = {
    cancel: ['Cancelar sessão', 'A sessão passa a cancelada e deixa de estar à venda.', 'Cancelar sessão'],
    delete: ['Eliminar sessão', 'Só é possível se não houver reservas nem vendas.', 'Eliminar'],
    tier: ['Eliminar preço', 'Se o preço já foi usado em pedidos, desative-o em vez de eliminar.', 'Eliminar'],
  };
  const current = confirm && confirmText[confirm.kind];
  const doConfirm = () => {
    if (confirm.kind === 'cancel') return run(() => api.patch(`/sessions/${session.id}`, { status: 'CANCELLED' }), 'Sessão cancelada.');
    if (confirm.kind === 'delete') return run(() => api.delete(`/sessions/${session.id}`), 'Sessão eliminada.');
    return run(() => api.delete(`/price-tiers/${confirm.tier.id}`), 'Preço eliminado.');
  };

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold">{formatDateTime(session.startsAt)}</h3>
          <p className="text-sm text-muted">
            {session.room.venue.name} — {session.room.name} · {session.capacity} lugares
            {session.serviceFeeBps > 0 && ` · taxa ${bpsToPercent(session.serviceFeeBps)}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={SESSION_STATUS[session.status].tone}>{SESSION_STATUS[session.status].label}</Badge>
          {session.status === 'SCHEDULED' && (
            <Button variant="secondary" size="sm" onClick={() => setConfirm({ kind: 'cancel' })}>
              Cancelar
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setConfirm({ kind: 'delete' })} aria-label="Eliminar sessão">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <h4 className="text-sm font-semibold">Preços</h4>
        <Button variant="secondary" size="sm" onClick={() => setTierOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Novo preço
        </Button>
      </div>
      {session.priceTiers.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Sem preços. Adicione pelo menos um para poder publicar o evento.</p>
      ) : (
        <div className={`${table.wrap} mt-2`}>
          <table className={table.table}>
            <thead>
              <tr>
                <th className={table.th}>Nome</th>
                <th className={table.th}>Lugar</th>
                <th className={table.th}>Preço</th>
                <th className={table.th}>Vendidos</th>
                <th className={table.th}>Ativo</th>
                <th className={table.th}>
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {session.priceTiers.map((t) => (
                <tr key={t.id}>
                  <td className={table.td}>
                    {t.name} {t.isPresale && <Badge tone="accent">Pré-venda</Badge>}
                  </td>
                  <td className={table.td}>{t.seatType ? SEAT_TYPE_LABEL[t.seatType] : 'Lotação livre'}</td>
                  <td className={table.td}>{formatKz(t.priceKz)}</td>
                  <td className={table.td}>
                    {t.soldCount}
                    {t.quota ? ` / ${t.quota}` : ''}
                  </td>
                  <td className={table.td}>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => run(() => api.patch(`/price-tiers/${t.id}`, { isActive: !t.isActive }), t.isActive ? 'Preço desativado.' : 'Preço ativado.')}
                      aria-label={`${t.isActive ? 'Desativar' : 'Ativar'} ${t.name}`}
                    >
                      {t.isActive ? 'Sim' : 'Não'}
                    </Button>
                  </td>
                  <td className={table.td}>
                    <Button variant="ghost" size="sm" onClick={() => setConfirm({ kind: 'tier', tier: t })} aria-label={`Eliminar ${t.name}`}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tierOpen && (
        <TierModal
          session={session}
          onClose={() => setTierOpen(false)}
          onSaved={() => {
            setTierOpen(false);
            onChanged();
          }}
        />
      )}
      {current && (
        <ConfirmModal open onClose={() => setConfirm(null)} onConfirm={doConfirm} title={current[0]} confirmLabel={current[2]} loading={busy}>
          {current[1]}
        </ConfirmModal>
      )}
    </Card>
  );
}

function SessionsSection({ event }) {
  const [open, setOpen] = useState(false);
  const sessions = useFetch(() => api.get(`/events/${event.id}/sessions`).then((r) => r.data.sessions), [event.id]);
  const rooms = useRooms(event.companyId);
  const locked = event.status === 'ARCHIVED';

  return (
    <section aria-labelledby="sessoes-titulo">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="sessoes-titulo" className="text-lg font-bold">
          Sessões e preços
        </h2>
        {!locked && (
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova sessão
          </Button>
        )}
      </div>
      <QueryState loading={sessions.loading} error={sessions.error} onRetry={sessions.reload}>
        {sessions.data?.length === 0 ? (
          <EmptyState title="Sem sessões">Adicione a primeira sessão (data, hora e sala) para este evento.</EmptyState>
        ) : (
          <div className="space-y-4">
            {sessions.data?.map((s) => (
              <SessionCard key={s.id} session={s} onChanged={sessions.reload} />
            ))}
          </div>
        )}
      </QueryState>
      {open && (
        <SessionModal
          event={event}
          rooms={rooms.data ?? []}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            sessions.reload();
          }}
        />
      )}
    </section>
  );
}

// ───────── Página ─────────
export default function AdminEventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: event, loading, error, reload } = useFetch(() => api.get(`/events/${id}`).then((r) => r.data.event), [id]);
  const [confirm, setConfirm] = useState(null); // { kind: 'status', action } | { kind: 'delete' }
  const [busy, setBusy] = useState(false);

  const changeStatus = async (to) => {
    setBusy(true);
    try {
      await api.post(`/events/${id}/status`, { status: to });
      toast.success('Estado atualizado.');
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/events/${id}`);
      toast.success('Evento eliminado.');
      navigate('/gestao/eventos');
    } catch (err) {
      toast.error(getErrorMessage(err));
      setBusy(false);
      setConfirm(null);
    }
  };

  return (
    <QueryState loading={loading} error={error} onRetry={reload}>
      {event && (
        <div className="space-y-6">
          <Link to="/gestao/eventos" className="inline-flex items-center gap-2 text-sm text-muted hover:text-text">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Eventos
          </Link>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold sm:text-3xl">{event.title}</h1>
              <Badge tone={EVENT_STATUS[event.status].tone}>{EVENT_STATUS[event.status].label}</Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              {EVENT_ACTIONS[event.status].map((a) => (
                <Button key={a.to} variant={a.variant} size="sm" loading={busy} onClick={() => (a.to === 'ARCHIVED' ? setConfirm({ kind: 'status', action: a }) : changeStatus(a.to))}>
                  {a.label}
                </Button>
              ))}
              <Button variant="ghost" size="sm" onClick={() => setConfirm({ kind: 'delete' })}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Eliminar
              </Button>
            </div>
          </div>
          {event.status === 'DRAFT' && (
            <Alert>Este evento ainda não está visível ao público. Adicione uma sessão futura com pelo menos um preço e publique-o.</Alert>
          )}

          <EventForm key={event.updatedAt} event={event} onSaved={reload} />
          <SessionsSection event={event} />
        </div>
      )}

      {confirm?.kind === 'status' && (
        <ConfirmModal open onClose={() => setConfirm(null)} onConfirm={() => changeStatus(confirm.action.to)} title="Arquivar evento" confirmLabel="Arquivar" loading={busy}>
          Um evento arquivado deixa de ser público e já não pode ser editado nem reaberto.
        </ConfirmModal>
      )}
      {confirm?.kind === 'delete' && (
        <ConfirmModal open onClose={() => setConfirm(null)} onConfirm={remove} title="Eliminar evento" confirmLabel="Eliminar" loading={busy}>
          Elimina o evento e as suas sessões. Só é possível se não houver reservas nem vendas; caso contrário, arquive-o.
        </ConfirmModal>
      )}
    </QueryState>
  );
}
