import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@/context/AuthContext.jsx';
import { getErrorMessage } from '@/lib/api.js';
import { registerSchema } from '@/lib/schemas.js';
import { Button, ButtonLink } from '@/components/ui/Button.jsx';
import { Input } from '@/components/ui/Field.jsx';
import { Alert } from '@/components/ui/Feedback.jsx';
import { AuthCard } from './AuthCard.jsx';

export default function RegisterPage() {
  const { register: signUp } = useAuth();
  const [error, setError] = useState('');
  const [doneEmail, setDoneEmail] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(registerSchema) });

  const onSubmit = async ({ name, email, phone, password }) => {
    setError('');
    try {
      await signUp({ name, email, password, ...(phone ? { phone } : {}) });
      setDoneEmail(email);
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível criar a conta.'));
    }
  };

  if (doneEmail) {
    return (
      <AuthCard title="Confirme o seu email">
        <Alert tone="success">
          Enviámos um link de confirmação para <strong>{doneEmail}</strong>.
        </Alert>
        <ButtonLink to="/entrar" className="mt-5 w-full">
          Ir para o início de sessão
        </ButtonLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Criar conta"
      subtitle="Compre ingressos e consulte-os quando quiser."
      footer={
        <>
          Já tem conta?{' '}
          <Link to="/entrar" className="font-semibold text-accent-fg underline">
            Entrar
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <Input label="Nome" autoComplete="name" error={errors.name?.message} {...register('name')} />
        <Input label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Input label="Telefone (opcional)" type="tel" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
        <Input label="Palavra-passe" type="password" autoComplete="new-password" hint="Mínimo de 8 caracteres, com letras e números." error={errors.password?.message} {...register('password')} />
        <Input label="Confirmar palavra-passe" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
        <Button type="submit" loading={isSubmitting} className="w-full">
          Criar conta
        </Button>
      </form>
    </AuthCard>
  );
}
