import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, getErrorMessage, setAccessToken } from '@/lib/api.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { useFetch } from '@/lib/useFetch.js';
import { changePasswordSchema, phoneField } from '@/lib/schemas.js';
import { ROLE_LABEL } from '@/lib/labels.js';
import { formatDate } from '@/lib/format.js';
import { Button } from '@/components/ui/Button.jsx';
import { Input } from '@/components/ui/Field.jsx';
import { Alert, Badge, QueryState } from '@/components/ui/Feedback.jsx';
import { Card, PageHeader } from '@/components/ui/Card.jsx';
import { useToast } from '@/components/ui/Toast.jsx';

const profileSchema = z.object({ name: z.string().trim().min(2, 'Indique o seu nome').max(100), phone: phoneField });

function ProfileForm() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const { register, handleSubmit, formState: { errors, isSubmitting, isDirty } } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name, phone: user.phone ?? '' },
  });

  const onSubmit = async ({ name, phone }) => {
    try {
      const { data } = await api.patch('/users/me', { name, phone: phone || null });
      setUser(data.user);
      toast.success('Dados atualizados.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <Card className="p-6">
      <h2 className="text-lg font-bold">Dados pessoais</h2>
      <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
        {user.email}
        <Badge tone={user.emailVerified ? 'success' : 'warning'}>{user.emailVerified ? 'Email confirmado' : 'Email por confirmar'}</Badge>
        <Badge tone="accent">{ROLE_LABEL[user.role]}</Badge>
      </p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
        <Input label="Nome" autoComplete="name" error={errors.name?.message} {...register('name')} />
        <Input label="Telefone" type="tel" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          Guardar
        </Button>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const toast = useToast();
  const [error, setError] = useState('');
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(changePasswordSchema) });

  const onSubmit = async ({ currentPassword, newPassword }) => {
    setError('');
    try {
      const { data } = await api.post('/auth/change-password', { currentPassword, newPassword });
      setAccessToken(data.accessToken); // o servidor revogou as outras sessões e abriu uma nova
      reset();
      toast.success('Palavra-passe alterada. As outras sessões foram terminadas.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <Card className="p-6">
      <h2 className="text-lg font-bold">Alterar palavra-passe</h2>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <Input label="Palavra-passe atual" type="password" autoComplete="current-password" error={errors.currentPassword?.message} {...register('currentPassword')} />
        <Input label="Nova palavra-passe" type="password" autoComplete="new-password" hint="Mínimo de 8 caracteres, com letras e números." error={errors.newPassword?.message} {...register('newPassword')} />
        <Input label="Confirmar nova palavra-passe" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
        <Button type="submit" loading={isSubmitting}>
          Alterar palavra-passe
        </Button>
      </form>
    </Card>
  );
}

function Sessions() {
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(() => api.get('/auth/sessions').then((r) => r.data.sessions), []);

  const revoke = async (id) => {
    try {
      await api.delete(`/auth/sessions/${id}`);
      toast.success('Sessão terminada.');
      reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <Card className="p-6">
      <h2 className="text-lg font-bold">Sessões ativas</h2>
      <p className="mt-1 text-sm text-muted">Dispositivos com sessão iniciada. Termine as que não reconhece.</p>
      <div className="mt-4">
        <QueryState loading={loading} error={error} onRetry={reload}>
          <ul className="divide-y divide-border">
            {data?.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{s.userAgent ?? 'Dispositivo desconhecido'}</p>
                  <p className="text-muted">
                    {s.ip ?? 'IP desconhecido'} · iniciada a {formatDate(s.createdAt)}
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => revoke(s.id)}>
                  Terminar
                </Button>
              </li>
            ))}
          </ul>
        </QueryState>
      </div>
    </Card>
  );
}

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="A minha conta" />
      <ProfileForm />
      <PasswordForm />
      <Sessions />
    </div>
  );
}
