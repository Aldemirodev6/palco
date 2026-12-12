import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, getErrorMessage } from '@/lib/api.js';
import { useFetch } from '@/lib/useFetch.js';
import { emailField, phoneField } from '@/lib/schemas.js';
import { Button } from '@/components/ui/Button.jsx';
import { Input } from '@/components/ui/Field.jsx';
import { Alert, Badge, EmptyState, QueryState } from '@/components/ui/Feedback.jsx';
import { PageHeader } from '@/components/ui/Card.jsx';
import { Modal } from '@/components/ui/Modal.jsx';
import { Pagination } from '@/components/ui/Pagination.jsx';
import { useToast } from '@/components/ui/Toast.jsx';
import { table } from './shared.jsx';

const schema = z.object({
  name: z.string().trim().min(2, 'Indique o nome').max(120),
  email: z.union([z.literal(''), emailField]),
  phone: phoneField,
});

function CreateModal({ onClose, onSaved }) {
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', phone: '' },
  });

  const onSubmit = async (v) => {
    setError('');
    try {
      await api.post('/companies', { name: v.name, ...(v.email ? { email: v.email } : {}), ...(v.phone ? { phone: v.phone } : {}) });
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <Modal open onClose={onClose} title="Nova companhia">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <Input label="Nome" error={errors.name?.message} {...register('name')} />
        <Input label="Email (opcional)" type="email" error={errors.email?.message} {...register('email')} />
        <Input label="Telefone (opcional)" type="tel" error={errors.phone?.message} {...register('phone')} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={isSubmitting}>
            Criar companhia
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminCompanies() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const { data, loading, error, reload } = useFetch(() => api.get('/companies', { params: { page, pageSize: 20 } }).then((r) => r.data), [page]);

  const toggle = async (c) => {
    try {
      await api.patch(`/companies/${c.id}`, { isActive: !c.isActive });
      toast.success(c.isActive ? 'Companhia desativada.' : 'Companhia ativada.');
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <>
      <PageHeader
        title="Companhias"
        description="Companhias e produtoras que vendem na plataforma."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova companhia
          </Button>
        }
      />
      <QueryState loading={loading} error={error} onRetry={reload}>
        {data?.items.length === 0 ? (
          <EmptyState title="Sem companhias">Crie a primeira companhia para começar.</EmptyState>
        ) : (
          <>
            <div className={table.wrap}>
              <table className={table.table}>
                <thead>
                  <tr>
                    <th className={table.th}>Nome</th>
                    <th className={table.th}>Identificador</th>
                    <th className={table.th}>Estado</th>
                    <th className={table.th}>
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data?.items.map((c) => (
                    <tr key={c.id}>
                      <td className={`${table.td} font-medium`}>{c.name}</td>
                      <td className={`${table.td} font-mono text-xs`}>{c.slug}</td>
                      <td className={table.td}>
                        <Badge tone={c.isActive ? 'success' : 'neutral'}>{c.isActive ? 'Ativa' : 'Inativa'}</Badge>
                      </td>
                      <td className={table.td}>
                        <Button variant="secondary" size="sm" onClick={() => toggle(c)}>
                          {c.isActive ? 'Desativar' : 'Ativar'}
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
            toast.success('Companhia criada.');
            reload();
          }}
        />
      )}
    </>
  );
}
