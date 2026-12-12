import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext.jsx';
import { Spinner } from '@/components/ui/Feedback.jsx';
import { EmptyState } from '@/components/ui/Feedback.jsx';
import { ButtonLink } from '@/components/ui/Button.jsx';

/** Exige sessão iniciada; guarda a página pedida para voltar depois do login. */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Spinner />;
  if (status === 'anonymous') return <Navigate to="/entrar" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

/** Exige um dos perfis indicados. O backend volta a validar tudo; isto é só experiência de utilização. */
export function RequireRole({ roles }) {
  const { status, user } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <Spinner />;
  if (status === 'anonymous') return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  if (!roles.includes(user.role)) {
    return (
      <EmptyState title="Sem permissão" action={<ButtonLink to="/">Voltar ao início</ButtonLink>}>
        A sua conta não tem acesso a esta área.
      </EmptyState>
    );
  }
  return <Outlet />;
}
