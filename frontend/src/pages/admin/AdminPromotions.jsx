import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, getErrorMessage } from '@/lib/api.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { useFetch } from '@/lib/useFetch.js';
import { formatDate, formatKz, fromLocalInput } from '@/lib/format.js';
import { intField } from '@/lib/schemas.js';
import { Button } from '@/components/ui/Button.jsx';
import { Input, Select } from '@/components/ui/Field.jsx';
import { Alert, Badge, EmptyState, QueryState } from '@/components/ui/Feedback.jsx';
import { PageHeader } from '@/components/ui/Card.jsx';
import { ConfirmModal, Modal } from '@/components/ui/Modal.jsx';
import { Pagination } from '@/components/ui/Pagination.jsx';
import { useToast } from '@/components/ui/Toast.jsx';
import { CompanySelect, pickCompanyId, table, useCompanies } from './shared.jsx';

const schema = z
  .object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, '3–30 caracteres: letras, números, _ ou -'),
    type: z.enum(['PERCENT', 'FIXED']),
    value: intField(1, 10_000_000),
    eventId: z.string(),
    maxUses: z.string(),
    validFrom: z.string(),
    validUntil: z.string(),
    companyId: z.string().optional(),
  })
  .refine((v) => v.type !== 'PERCENT' || v.value <= 100, { message: 'A percentagem máxima é 100', path: ['value'] });

function CreateModal({ onClose, onSaved }) {
  const { user } = useAuth();
  const companies = useCompanies();
  const events = useFetch(() => api.get('/events', { params: { pageSize: 100 } }).then((r) => r.data.items), []);
  const [error, setError] = useState('');
  const { register, handleSubmit, watch, setError: setFieldError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { code: '', type: 'PERCENT', value: 10, eventId: '', maxUses: '', validFrom: '', validUntil: '', companyId: '' },
  });
  const companyId = watch('companyId');
  const eventOptions = (events.data ?? []).filter((e) => user.role !== 'ADMIN' || e.companyId === companyId);

  const onSubmit = async (v) => {
    setError('');
    const company = pickCompanyId(user, v, setFieldError);
    if (company === null) return;
    try {
      await api.post('/promotions', {
        code: v.code,
        type: v.type,
        value: v.value,
        companyId: company,
        ...(v.eventId ? { eventId: v.eventId } : {}),
        ...(v.maxUses ? { maxUses: Number(v.maxUses) } : {}),
        ...(v.validFrom ? { validFrom: fromLocalInput(v.validFrom) } : {}),
        ...(v.validUntil ? { validUntil: fromLocalInput(v.validUntil) } : {}),
      });
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <Modal open onClose={onClose} title="Nova promoção">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        {user.role === 'ADMIN' && <CompanySelect companies={companies.data ?? []} error={errors.companyId?.message} registration={register('companyId')} />}
        <Input label="Código" placeholder="NATAL10" error={errors.code?.message} {...register('code')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Tipo de desconto" {...register('type')}>
            <option value="PERCENT">Percentagem (%)</option>
            <option value="FIXED">Valor fixo (Kz)</option>
          </Select>
          <Input label="Valor" type="number" min="1" error={errors.value?.message} {...register('value')} />
        </div>
        <Select label="Aplica-se a" {...register('eventId')}>
          <option value="">Todos os eventos da companhia</option>
          {eventOptions.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </Select>
        <Input label="Limite de utilizações (opcional)" type="number" min="1" {...register('maxUses')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Válido de" type="datetime-local" {...register('validFrom')} />
          <Input label="Válido até" type="datetime-local" {...register('validUntil')} />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={isSubmitting}>
            Criar promoção
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminPromotions() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const { data, loading, error, reload } = useFetch(() => api.get('/promotions', { params: { page, pageSize: 20 } }).then((r) => r.data), [page]);

  const toggle = async (p) => {
    try {
      await api.patch(`/promotions/${p.id}`, { isActive: !p.isActive });
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };
  const remove = async () => {
    try {
      await api.delete(`/promotions/${toDelete.id}`);
      toast.success('Promoção eliminada.');
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setToDelete(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Promoções"
        description="Códigos de desconto aplicados no checkout."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova promoção
          </Button>
        }
      />
      <QueryState loading={loading} error={error} onRetry={reload}>
        {data?.items.length === 0 ? (
          <EmptyState title="Sem promoções">Crie um código para oferecer descontos.</EmptyState>
        ) : (
          <>
            <div className={table.wrap}>
              <table className={table.table}>
                <thead>
                  <tr>
                    <th className={table.th}>Código</th>
                    <th className={table.th}>Desconto</th>
                    <th className={table.th}>Utilizações</th>
                    <th className={table.th}>Validade</th>
                    <th className={table.th}>Estado</th>
                    <th className={table.th}>
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data?.items.map((p) => (
                    <tr key={p.id}>
                      <td className={`${table.td} font-mono font-semibold`}>{p.code}</td>
                      <td className={table.td}>{p.type === 'PERCENT' ? `${p.value}%` : formatKz(p.value)}</td>
                      <td className={table.td}>
                        {p.usedCount}
                        {p.maxUses ? ` / ${p.maxUses}` : ''}
                      </td>
                      <td className={table.td}>{p.validFrom || p.validUntil ? `${formatDate(p.validFrom)} → ${formatDate(p.validUntil)}` : 'Sem limite'}</td>
                      <td className={table.td}>
                        <button type="button" onClick={() => toggle(p)} aria-label={`${p.isActive ? 'Desativar' : 'Ativar'} ${p.code}`}>
                          <Badge tone={p.isActive ? 'success' : 'neutral'}>{p.isActive ? 'Ativa' : 'Inativa'}</Badge>
                        </button>
                      </td>
                      <td className={table.td}>
                        <Button variant="ghost" size="sm" onClick={() => setToDelete(p)} aria-label={`Eliminar ${p.code}`}>
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data && <Pagination page={page} pageSize={20} total={data.total} onChange={setPage} />}
          </>
        )}
      </QueryState>
      {open && (
        <CreateModal
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            reload();
          }}
        />
      )}
      <ConfirmModal open={Boolean(toDelete)} onClose={() => setToDelete(null)} onConfirm={remove} title="Eliminar promoção" confirmLabel="Eliminar">
        {toDelete && `Eliminar o código ${toDelete.code}? Se já foi utilizado, desative-o em vez de eliminar.`}
      </ConfirmModal>
    </>
  );
}
