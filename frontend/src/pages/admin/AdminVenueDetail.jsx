import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, getErrorMessage } from '@/lib/api.js';
import { useFetch } from '@/lib/useFetch.js';
import { intField } from '@/lib/schemas.js';
import { Button } from '@/components/ui/Button.jsx';
import { Checkbox, Input, Select } from '@/components/ui/Field.jsx';
import { Alert, Badge, EmptyState, QueryState } from '@/components/ui/Feedback.jsx';
import { Card } from '@/components/ui/Card.jsx';
import { ConfirmModal, Modal } from '@/components/ui/Modal.jsx';
import { useToast } from '@/components/ui/Toast.jsx';
import { SeatMap } from '@/components/events/SeatMap.jsx';

// ───────── Criar sala ─────────
const roomSchema = z.object({
  name: z.string().trim().min(1, 'Indique o nome').max(80),
  hasNumberedSeats: z.boolean(),
  capacity: intField(1, 100_000),
});

function RoomModal({ venueId, onClose, onSaved }) {
  const [error, setError] = useState('');
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(roomSchema),
    defaultValues: { name: '', hasNumberedSeats: true, capacity: 1 },
  });
  const numbered = watch('hasNumberedSeats');

  const onSubmit = async (v) => {
    setError('');
    try {
      await api.post(`/venues/${venueId}/rooms`, v);
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <Modal open onClose={onClose} title="Nova sala">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <Input label="Nome da sala" error={errors.name?.message} {...register('name')} />
        <Checkbox label="Lugares numerados (mapa de lugares)" {...register('hasNumberedSeats')} />
        <Input
          label="Capacidade"
          type="number"
          min="1"
          hint={numbered ? 'Será calculada quando gerar o mapa de lugares.' : 'Lotação livre: número máximo de pessoas.'}
          error={errors.capacity?.message}
          {...register('capacity')}
        />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={isSubmitting}>
            Criar sala
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ───────── Gerador de lugares ─────────
const seatsSchema = z
  .object({
    rows: z
      .array(
        z.object({
          row: z.string().trim().toUpperCase().regex(/^[A-Z]{1,2}$/, 'Fila: 1–2 letras'),
          seats: intField(1, 100),
          type: z.enum(['NORMAL', 'VIP']),
        }),
      )
      .min(1, 'Adicione pelo menos uma fila')
      .max(60),
    replace: z.boolean(),
  })
  .superRefine((v, ctx) => {
    const labels = v.rows.map((r) => r.row);
    if (new Set(labels).size !== labels.length) ctx.addIssue({ code: 'custom', message: 'Há filas repetidas', path: ['rows'] });
    if (v.rows.reduce((n, r) => n + r.seats, 0) > 5000) ctx.addIssue({ code: 'custom', message: 'Máximo de 5000 lugares', path: ['rows'] });
  });

const nextLabel = (rows) => {
  const last = rows.at(-1)?.row ?? '@';
  return last.length === 1 && last < 'Z' ? String.fromCharCode(last.charCodeAt(0) + 1) : '';
};

function SeatsModal({ room, hasSeats, onClose, onSaved }) {
  const [error, setError] = useState('');
  const { register, control, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(seatsSchema),
    defaultValues: {
      rows: [
        { row: 'A', seats: 10, type: 'VIP' },
        { row: 'B', seats: 10, type: 'VIP' },
        { row: 'C', seats: 12, type: 'NORMAL' },
        { row: 'D', seats: 12, type: 'NORMAL' },
      ],
      replace: hasSeats,
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'rows' });
  const rows = watch('rows');
  const total = rows.reduce((n, r) => n + (Number(r.seats) || 0), 0);

  const onSubmit = async (v) => {
    setError('');
    try {
      await api.post(`/rooms/${room.id}/seats/generate`, v);
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <Modal open onClose={onClose} title={`Mapa de lugares — ${room.name}`} wide>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <p className="text-sm text-muted">Cada linha é uma fila. Os lugares são numerados a partir de 1.</p>
        <div className="space-y-2">
          {fields.map((f, i) => (
            <div key={f.id} className="grid grid-cols-[80px_1fr_1fr_auto] items-end gap-2">
              <Input label={i === 0 ? 'Fila' : <span className="sr-only">Fila</span>} maxLength={2} error={errors.rows?.[i]?.row?.message} {...register(`rows.${i}.row`)} />
              <Input label={i === 0 ? 'Lugares' : <span className="sr-only">Lugares</span>} type="number" min="1" max="100" error={errors.rows?.[i]?.seats?.message} {...register(`rows.${i}.seats`)} />
              <Select label={i === 0 ? 'Tipo' : <span className="sr-only">Tipo</span>} {...register(`rows.${i}.type`)}>
                <option value="NORMAL">Normal</option>
                <option value="VIP">VIP</option>
              </Select>
              <Button variant="ghost" onClick={() => remove(i)} disabled={fields.length === 1} aria-label={`Remover fila ${rows[i]?.row ?? i + 1}`}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
        {errors.rows?.message && <p role="alert" className="text-sm text-danger">{errors.rows.message}</p>}
        {errors.rows?.root?.message && <p role="alert" className="text-sm text-danger">{errors.rows.root.message}</p>}
        <Button variant="secondary" size="sm" onClick={() => append({ row: nextLabel(rows), seats: 12, type: 'NORMAL' })}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Adicionar fila
        </Button>
        {hasSeats && (
          <Checkbox label="Substituir os lugares existentes (só se não houver reservas ou vendas)" {...register('replace')} />
        )}
        <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
          <p className="text-sm">
            Total: <strong>{total}</strong> lugares
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Gerar lugares
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

// ───────── Sala ─────────
function RoomCard({ roomId }) {
  const [seatsOpen, setSeatsOpen] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const room = useFetch(() => api.get(`/rooms/${roomId}`).then((r) => r.data.room), [roomId]);
  const seats = useFetch(() => (showMap ? api.get(`/rooms/${roomId}/seats`).then((r) => r.data.seats) : Promise.resolve(null)), [roomId, showMap]);

  const r = room.data;
  const seatTotal = r ? r.seatCounts.NORMAL + r.seatCounts.VIP : 0;

  return (
    <Card className="p-5">
      <QueryState loading={room.loading} error={room.error} onRetry={room.reload}>
        {r && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold">{r.name}</h3>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                  {r.capacity} lugares
                  <Badge tone={r.hasNumberedSeats ? 'accent' : 'neutral'}>{r.hasNumberedSeats ? 'Lugares numerados' : 'Lotação livre'}</Badge>
                  {r.hasNumberedSeats && seatTotal > 0 && (
                    <span>
                      {r.seatCounts.VIP} VIP · {r.seatCounts.NORMAL} normais
                    </span>
                  )}
                </p>
              </div>
              {r.hasNumberedSeats && (
                <div className="flex gap-2">
                  {seatTotal > 0 && (
                    <Button variant="ghost" size="sm" onClick={() => setShowMap((s) => !s)} aria-expanded={showMap}>
                      {showMap ? 'Esconder mapa' : 'Ver mapa'}
                    </Button>
                  )}
                  <Button variant="secondary" size="sm" onClick={() => setSeatsOpen(true)}>
                    {seatTotal > 0 ? 'Refazer lugares' : 'Gerar lugares'}
                  </Button>
                </div>
              )}
            </div>
            {r.hasNumberedSeats && seatTotal === 0 && (
              <Alert className="mt-4">Esta sala ainda não tem lugares. Gere o mapa para poder criar sessões.</Alert>
            )}
            {showMap && seats.data && (
              <div className="mt-5">
                <SeatMap seats={seats.data.filter((s) => s.isActive).map((s) => ({ ...s, status: 'AVAILABLE' }))} />
              </div>
            )}
            {seatsOpen && (
              <SeatsModal
                room={r}
                hasSeats={seatTotal > 0}
                onClose={() => setSeatsOpen(false)}
                onSaved={() => {
                  setSeatsOpen(false);
                  room.reload();
                  seats.reload();
                }}
              />
            )}
          </>
        )}
      </QueryState>
    </Card>
  );
}

// ───────── Página ─────────
export default function AdminVenueDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: venue, loading, error, reload } = useFetch(() => api.get(`/venues/${id}`).then((r) => r.data.venue), [id]);
  const [roomOpen, setRoomOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const remove = async () => {
    try {
      await api.delete(`/venues/${id}`);
      toast.success('Local eliminado.');
      navigate('/gestao/locais');
    } catch (err) {
      toast.error(getErrorMessage(err));
      setConfirm(false);
    }
  };

  return (
    <QueryState loading={loading} error={error} onRetry={reload}>
      {venue && (
        <div className="space-y-6">
          <Link to="/gestao/locais" className="inline-flex items-center gap-2 text-sm text-muted hover:text-text">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Locais e salas
          </Link>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">{venue.name}</h1>
              <p className="text-sm text-muted">{[venue.address, venue.city].filter(Boolean).join(', ') || 'Sem morada'}</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setRoomOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Nova sala
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirm(true)}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Eliminar
              </Button>
            </div>
          </div>

          {venue.rooms.length === 0 ? (
            <EmptyState title="Sem salas">Crie a primeira sala deste local.</EmptyState>
          ) : (
            <div className="space-y-4">
              {venue.rooms.map((r) => (
                <RoomCard key={r.id} roomId={r.id} />
              ))}
            </div>
          )}

          {roomOpen && (
            <RoomModal
              venueId={id}
              onClose={() => setRoomOpen(false)}
              onSaved={() => {
                setRoomOpen(false);
                reload();
              }}
            />
          )}
          <ConfirmModal open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} title="Eliminar local" confirmLabel="Eliminar">
            Só é possível eliminar um local sem salas.
          </ConfirmModal>
        </div>
      )}
    </QueryState>
  );
}
