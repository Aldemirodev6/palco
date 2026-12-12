import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, getErrorMessage } from '@/lib/api.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { useFetch } from '@/lib/useFetch.js';
import { Button } from '@/components/ui/Button.jsx';
import { Input } from '@/components/ui/Field.jsx';
import { Alert, EmptyState, QueryState } from '@/components/ui/Feedback.jsx';
import { PageHeader } from '@/components/ui/Card.jsx';
import { Modal } from '@/components/ui/Modal.jsx';
import { Pagination } from '@/components/ui/Pagination.jsx';
import { CompanySelect, pickCompanyId, table, useCompanies } from './shared.jsx';

const schema = z.object({
  name: z.string().trim().min(2, 'Indique o nome').max(120),
  address: z.string().trim().max(200),
  city: z.string().trim().max(80),
  companyId: z.string().optional(),
});

function CreateVenueModal({ onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const companies = useCompanies();
  const [error, setError] = useState('');
  const { register, handleSubmit, setError: setFieldError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', address: '', city: 'Luanda', companyId: '' },
  });

  const onSubmit = async (v) => {
    setError('');
    const companyId = pickCompanyId(user, v, setFieldError);
    if (companyId === null) return;
    try {
      const { data } = await api.post('/venues', {
        name: v.name,
        companyId,
        ...(v.address ? { address: v.address } : {}),
        ...(v.city ? { city: v.city } : {}),
      });
      navigate(`/gestao/locais/${data.venue.id}`);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <Modal open onClose={onClose} title="Novo local">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        {user.role === 'ADMIN' && <CompanySelect companies={companies.data ?? []} error={errors.companyId?.message} registration={register('companyId')} />}
        <Input label="Nome do teatro / local" error={errors.name?.message} {...register('name')} />
        <Input label="Morada" error={errors.address?.message} {...register('address')} />
        <Input label="Cidade" error={errors.city?.message} {...register('city')} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={isSubmitting}>
            Criar local
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminVenues() {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const { data, loading, error, reload } = useFetch(() => api.get('/venues', { params: { page, pageSize: 20 } }).then((r) => r.data), [page]);

  return (
    <>
      <PageHeader
        title="Locais e salas"
        description="Teatros e salas onde decorrem as sessões."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo local
          </Button>
        }
      />
      <QueryState loading={loading} error={error} onRetry={reload}>
        {data?.items.length === 0 ? (
          <EmptyState title="Ainda não há locais">Crie o seu teatro e depois as salas e o mapa de lugares.</EmptyState>
        ) : (
          <>
            <div className={table.wrap}>
              <table className={table.table}>
                <thead>
                  <tr>
                    <th className={table.th}>Local</th>
                    <th className={table.th}>Cidade</th>
                    <th className={table.th}>Salas</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.items.map((v) => (
                    <tr key={v.id}>
                      <td className={table.td}>
                        <Link to={`/gestao/locais/${v.id}`} className="font-semibold text-accent-fg hover:underline">
                          {v.name}
                        </Link>
                        {v.address && <span className="ml-2 text-xs text-muted">{v.address}</span>}
                      </td>
                      <td className={table.td}>{v.city ?? '—'}</td>
                      <td className={table.td}>{v._count.rooms}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data && <Pagination page={page} pageSize={20} total={data.total} onChange={setPage} />}
          </>
        )}
      </QueryState>
      {open && <CreateVenueModal onClose={() => setOpen(false)} />}
    </>
  );
}
