import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { api, getErrorMessage } from '@/lib/api.js';
import { resetSchema } from '@/lib/schemas.js';
import { Button, ButtonLink } from '@/components/ui/Button.jsx';
import { Input } from '@/components/ui/Field.jsx';
import { Alert } from '@/components/ui/Feedback.jsx';
import { AuthCard } from './AuthCard.jsx';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(resetSchema) });

  const onSubmit = async ({ password }) => {
    setError('');
    try {
      await api.post('/auth/reset-password', { token, password });
      setDone(true);
    } catch (err) {
      setError(getErrorMessage(err, 'Link inválido ou expirado.'));
    }
  };

  if (!token) {
    return (
      <AuthCard title="Nova palavra-passe">
        <Alert tone="error">Link inválido.</Alert>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Nova palavra-passe" subtitle="Escolha uma palavra-passe segura.">
      {done ? (
        <>
          <Alert tone="success">Palavra-passe definida. Já pode entrar.</Alert>
          <ButtonLink to="/entrar" className="mt-5 w-full">
            Entrar
          </ButtonLink>
        </>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {error && <Alert tone="error">{error}</Alert>}
          <Input label="Nova palavra-passe" type="password" autoComplete="new-password" hint="Mínimo de 8 caracteres, com letras e números." error={errors.password?.message} {...register('password')} />
          <Input label="Confirmar palavra-passe" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
          <Button type="submit" loading={isSubmitting} className="w-full">
            Guardar palavra-passe
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
