import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, getErrorMessage } from '@/lib/api.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { useFetch } from '@/lib/useFetch.js';
import { emailField, phoneField } from '@/lib/schemas.js';
import { ROLE_LABEL } from '@/lib/labels.js';
import { Button } from '@/components/ui/Button.jsx';
import { Input, Select } from '@/components/ui/Field.jsx';
import { Alert, Badge, EmptyState, QueryState } from '@/components/ui/Feedback.jsx';
import { PageHeader } from '@/components/ui/Card.jsx';
import { Modal } from '@/components/ui/Modal.jsx';
import { Pagination } from '@/components/ui/Pagination.jsx';
import { useToast } from '@/components/ui/Toast.jsx';
import { CompanySelect, table, useCompanies } from './shared.jsx';

const ROLES_BY_ACTOR = {
  ADMIN: ['ADMIN', 'EVENT_MANAGER', 'BOX_OFFICE', 'VALIDATOR'],
  EVENT_MANAGER: ['BOX_OFFICE', 'VALIDATOR'],
};

const schema = z.object({
  name: z.string().trim().min(2, 'Indique o nome').max(100),
  email: emailField,
  phone: phoneField,
  role: z.string().min(1, 'Escolha o perfil'),
  companyId: z.string().optional(),
});

function CreateModal({ onClose, onSaved }) {
  const { user } = useAuth();
  const companies = useCompanies();
  const [error, setError] = useState('');
  const roles = ROLES_BY_ACTOR[user.role];
  const { register, handleSubmit, watch, setError: setFieldError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', phone: '', role: '', companyId: '' },
  });
  const role = watch('role');
  const needsCompany = user.role === 'ADMIN' && role && role !== 'ADMIN';

  const onSubmit = async (v) => {
    setError('');
    if (needsCompany && !v.companyId) return setFieldError('companyId', { message: 'Escolha a companhia' });
    try {
      await api.post('/users', {
        name: v.name,
        email: v.email,
        role: v.role,
        ...(v.phone ? { phone: v.phone } : {}),
        ...(needsCompany ? { companyId: v.companyId } : {}),
      });
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <Modal open onClose={onClose} title="Convidar utilizador">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <Input label="Nome" error={errors.name?.message} {...register('name')} />
        <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
        <Input label="Telefone (opcional)" type="tel" error={errors.phone?.message} {...register('phone')} />
        <Select label="Perfil" error={errors.role?.message} {...register('role')}>
          <option value="">Escolha o perfil…</option>
          {roles.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </Select>
        {needsCompany && <CompanySelect companies={companies.data ?? []} error={errors.companyId?.message} registration={register('companyId')} />}
        <p className="text-xs text-muted">O utilizador recebe um email para definir a sua própria palavra-passe.</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={isSubmitting}>
            Enviar convite
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminUsers() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const { data, loading, error, reload } = useFetch(
    () => api.get('/users', { params: { page, pageSize: 20, role: role || undefined, q: q || undefined } }).then((r) => r.data),
    [page, role, q],
  );

  const toggle = async (u) => {
    try {
      await api.patch(`/users/${u.id}`, { isActive: !u.isActive });
      toast.success(u.isActive ? 'Utilizador desativado.' : 'Utilizador ativado.');
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <>
      <PageHeader
        title="Utilizadores"
        description="Equipa e contas da plataforma."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Convidar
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
          <label htmlFor="q-users" className="sr-only">
            Pesquisar utilizadores
          </label>
          <input id="q-users" name="q" type="search" placeholder="Nome ou email" className="min-h-[44px] w-64 rounded-lg border border-border bg-bg px-3.5 text-sm" />
        </form>
        <div className="w-52">
          <Select
            label="Perfil"
            value={role}
            onChange={(e) => {
              setPage(1);
              setRole(e.target.value);
            }}
          >
            <option value="">Todos os perfis</option>
            {Object.entries(ROLE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <QueryState loading={loading} error={error} onRetry={reload}>
        {data?.items.length === 0 ? (
          <EmptyState title="Sem utilizadores">Nenhum utilizador corresponde à pesquisa.</EmptyState>
        ) : (
          <>
            <div className={table.wrap}>
              <table className={table.table}>
                <thead>
                  <tr>
                    <th className={table.th}>Nome</th>
                    <th className={table.th}>Perfil</th>
                    <th className={table.th}>Estado</th>
                    <th className={table.th}>
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data?.items.map((u) => (
                    <tr key={u.id}>
                      <td className={table.td}>
                        <p className="font-medium">{u.name}</p>
                        <p className="text-xs text-muted">{u.email}</p>
                      </td>
                      <td className={table.td}>
                        <Badge tone="accent">{ROLE_LABEL[u.role]}</Badge>
                      </td>
                      <td className={table.td}>
                        {u.isActive === false ? <Badge tone="danger">Desativado</Badge> : <Badge tone="success">Ativo</Badge>}
                      </td>
                      <td className={table.td}>
                        {u.id !== me.id && u.role !== 'CUSTOMER' && (
                          <Button variant="secondary" size="sm" onClick={() => toggle(u)}>
                            {u.isActive === false ? 'Ativar' : 'Desativar'}
                          </Button>
                        )}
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
            toast.success('Convite enviado.');
            reload();
          }}
        />
      )}
    </>
  );
}
