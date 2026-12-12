import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, getErrorMessage } from '@/lib/api.js';
import { Alert, Spinner } from '@/components/ui/Feedback.jsx';
import { ButtonLink } from '@/components/ui/Button.jsx';
import { AuthCard } from './AuthCard.jsx';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState({ status: token ? 'loading' : 'error', message: 'Link inválido.' });
  const started = useRef(false); // o token é de uso único: evita o duplo pedido do StrictMode

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    api
      .post('/auth/verify-email', { token })
      .then(() => setState({ status: 'ok' }))
      .catch((err) => setState({ status: 'error', message: getErrorMessage(err, 'Link inválido ou expirado.') }));
  }, [token]);

  return (
    <AuthCard title="Confirmação de email">
      {state.status === 'loading' && <Spinner label="A confirmar…" />}
      {state.status === 'ok' && <Alert tone="success">Email confirmado com sucesso.</Alert>}
      {state.status === 'error' && <Alert tone="error">{state.message}</Alert>}
      {state.status !== 'loading' && (
        <ButtonLink to="/entrar" className="mt-5 w-full">
          Entrar
        </ButtonLink>
      )}
    </AuthCard>
  );
}
