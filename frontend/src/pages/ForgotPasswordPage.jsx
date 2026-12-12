import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api, getErrorMessage } from '@/lib/api.js';
import { emailField } from '@/lib/schemas.js';
import { Button } from '@/components/ui/Button.jsx';
import { Input } from '@/components/ui/Field.jsx';
import { Alert } from '@/components/ui/Feedback.jsx';
import { AuthCard } from './AuthCard.jsx';

const schema = z.object({ email: emailField });

export default function ForgotPasswordPage() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async ({ email }) => {
    setError('');
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setMessage(data.message);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <AuthCard
      title="Recuperar palavra-passe"
      subtitle="Enviamos um link para definir uma nova palavra-passe."
      footer={<Link to="/entrar" className="text-accent-fg underline">Voltar ao início de sessão</Link>}
    >
      {message ? (
        <Alert tone="success">{message}</Alert>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {error && <Alert tone="error">{error}</Alert>}
          <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <Button type="submit" loading={isSubmitting} className="w-full">
            Enviar link
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
