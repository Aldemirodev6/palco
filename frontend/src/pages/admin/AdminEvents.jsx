import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, getErrorMessage } from '@/lib/api.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { useFetch } from '@/lib/useFetch.js';
import { formatDate } from '@/lib/format.js';
import { EVENT_STATUS } from '@/lib/labels.js';
import { Button } from '@/components/ui/Button.jsx';
import { Input, Select, Textarea } from '@/components/ui/Field.jsx';
import { Alert, Badge, EmptyState, QueryState } from '@/components/ui/Feedback.jsx';
import { PageHeader } from '@/components/ui/Card.jsx';
import { Modal } from '@/components/ui/Modal.jsx';
import { Pagination } from '@/components/ui/Pagination.jsx';
import { CompanySelect, pickCompanyId, table, useCompanies } from './shared.jsx';

const schema = z.object({
  title: z.string().trim().min(2, 'Indique o título').max(150),
  synopsis: z.string().trim().max(5000),
  categoryId: z.string(),
  companyId: z.string().optional(),
});

function CreateEventModal({ open, onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const companies = useCompanies();
  const categories = useFetch(() => api.get('/catalog/categories').then((r) => r.data.categories), []);
  const { register, handleSubmit, setError: setFieldError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: '', synopsis: '', categoryId: '', companyId: '' },
  });

  const onSubmit = async (values) => {
    setError('');
    const companyId = pickCompanyId(user, values, setFieldError);
    if (companyId === null) return;
    try {
      const { data } = await api.post('/events', {
        title: values.title,
        companyId,
        ...(values.synopsis ? { synopsis: values.synopsis } : {}),
        ...(values.categoryId ? { categoryId: values.categoryId } : {}),
      });
      navigate(`/gestao/eventos/${data.event.id}`);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Novo evento">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        {user.role === 'ADMIN' && <CompanySelect companies={companies.data ?? []} error={errors.companyId?.message} registration={register('companyId')} />}
        <Input label="Título" error={errors.title?.message} {...register('title')} />
        <Select label="Categoria" {...register('categoryId')}>
          <option value="">Sem categoria</option>
          {categories.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        <Textarea label="Sinopse" error={errors.synopsis?.message} {...register('synopsis')} />
        <p className="text-xs text-muted">O evento é criado em rascunho. Depois adicione sessões e preços para o publicar.</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={isSubmitting}>
            Criar evento
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminEvents() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const { data, loading, error, reload } = useFetch(
    () => api.get('/events', { params: { page, pageSize: 20, status: status || undefined, q: q || undefined } }).then((r) => r.data),
    [page, status, q],
  );

  return (
    <>
      <PageHeader
        title="Eventos"
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo evento
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setQ(new FormData(e.currentTarget).get('q').trim());
          }}
        >
          <label htmlFor="q-eventos" className="sr-only">
            Pesquisar eventos
          </label>
          <input id="q-eventos" name="q" type="search" placeholder="Pesquisar por título" className="min-h-[44px] w-64 rounded-lg border border-border bg-bg px-3.5 text-sm" />
        </form>
        <div className="w-52">
          <Select
            label="Estado"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
          >
            <option value="">Todos os estados</option>
            {Object.entries(EVENT_STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <QueryState loading={loading} error={error} onRetry={reload}>
        {data?.items.length === 0 ? (
          <EmptyState title="Ainda não há eventos">Crie o primeiro evento para começar a vender ingressos.</EmptyState>
        ) : (
          <>
            <div className={table.wrap}>
              <table className={table.table}>
                <thead>
                  <tr>
                    <th className={table.th}>Título</th>
                    <th className={table.th}>Estado</th>
                    <th className={table.th}>Sessões</th>
                    <th className={table.th}>Criado em</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.items.map((e) => (
                    <tr key={e.id}>
                      <td className={table.td}>
                        <Link to={`/gestao/eventos/${e.id}`} className="font-semibold text-accent-fg hover:underline">
                          {e.title}
                        </Link>
                        {e.category && <span className="ml-2 text-xs text-muted">{e.category.name}</span>}
                      </td>
                      <td className={table.td}>
                        <Badge tone={EVENT_STATUS[e.status].tone}>{EVENT_STATUS[e.status].label}</Badge>
                      </td>
                      <td className={table.td}>{e._count.sessions}</td>
                      <td className={table.td}>{formatDate(e.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data && <Pagination page={page} pageSize={20} total={data.total} onChange={setPage} />}
          </>
        )}
      </QueryState>
      {open && <CreateEventModal open onClose={() => setOpen(false)} />}
    </>
  );
}
