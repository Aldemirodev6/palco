import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@/context/AuthContext.jsx';
import { getErrorMessage } from '@/lib/api.js';
import { loginSchema } from '@/lib/schemas.js';
import { Button } from '@/components/ui/Button.jsx';
import { Input } from '@/components/ui/Field.jsx';
import { Alert } from '@/components/ui/Feedback.jsx';
import { AuthCard } from './AuthCard.jsx';

export default function LoginPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from ?? '/';
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(loginSchema) });

  if (status === 'authenticated') return <Navigate to={from} replace />;

  const onSubmit = async ({ email, password }) => {
    setError('');
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível iniciar sessão.'));
    }
  };

  return (
    <AuthCard
      title="Entrar"
      subtitle="Aceda à sua conta PALCO."
      footer={
        <>
          Ainda não tem conta?{' '}
          <Link to="/registar" className="font-semibold text-accent-fg underline">
            Criar conta
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Input label="Palavra-passe" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <Button type="submit" loading={isSubmitting} className="w-full">
          Entrar
        </Button>
        <p className="text-center text-sm">
          <Link to="/recuperar-palavra-passe" className="text-accent-fg underline">
            Esqueceu a palavra-passe?
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
