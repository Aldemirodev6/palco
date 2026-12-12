import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Moon, Sun, User, X, ScanLine, ShoppingBasket, Ticket } from 'lucide-react';
import { useAuth, hasRole, MANAGEMENT_ROLES } from '@/context/AuthContext.jsx';
import { useTheme } from '@/context/ThemeContext.jsx';
import { useToast } from '@/components/ui/Toast.jsx';
import { ButtonLink } from '@/components/ui/Button.jsx';
import { Logo } from './Logo.jsx';

const link = ({ isActive }) =>
  `rounded-full px-3 py-2 text-sm font-medium ${isActive ? 'text-accent-fg' : 'text-text hover:text-accent-fg'}`;

export function AppLayout() {
  const { status, user, logout } = useAuth();
  const { isDark, toggle } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const onLogout = async () => {
    await logout();
    toast.success('Sessão terminada.');
    setOpen(false);
    navigate('/');
  };
  const close = () => setOpen(false);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-accent focus:px-3 focus:py-2 focus:text-white">
        Saltar para o conteúdo
      </a>
      <header className="sticky top-0 z-40 border-b border-border bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
            <NavLink to="/" end className={link}>
              Espetáculos
            </NavLink>
            {hasRole(user, ...MANAGEMENT_ROLES) && (
              <NavLink to="/gestao" className={link}>
                Gestão
              </NavLink>
            )}
            {hasRole(user, 'BOX_OFFICE') && <NavLink to="/bilheteira" className={link}><ShoppingBasket className="mr-1 inline h-4 w-4" />Bilheteira</NavLink>}
            {hasRole(user, 'VALIDATOR') && <NavLink to="/scanner" className={link}><ScanLine className="mr-1 inline h-4 w-4" />Scanner</NavLink>}
            {user?.role === 'CUSTOMER' && <NavLink to="/conta/bilhetes" className={link}><Ticket className="mr-1 inline h-4 w-4" />Ingressos</NavLink>}
          </nav>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggle}
              aria-label={isDark ? 'Mudar para o modo claro' : 'Mudar para o modo escuro'}
              className="rounded-full p-2.5 text-muted hover:bg-surface hover:text-text"
            >
              {isDark ? <Sun className="h-5 w-5" aria-hidden="true" /> : <Moon className="h-5 w-5" aria-hidden="true" />}
            </button>
            <div className="hidden items-center gap-2 md:flex">
              {status === 'authenticated' ? (
                <>
                  <Link to="/conta" className="inline-flex min-h-[40px] items-center gap-2 rounded-full px-3 text-sm font-medium hover:bg-surface">
                    <User className="h-4 w-4" aria-hidden="true" />
                    {user.name.split(' ')[0]}
                  </Link>
                  <button type="button" onClick={onLogout} className="inline-flex min-h-[40px] items-center gap-2 rounded-full px-3 text-sm text-muted hover:bg-surface hover:text-text">
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Sair
                  </button>
                </>
              ) : (
                status === 'anonymous' && (
                  <>
                    <ButtonLink to="/entrar" variant="ghost" size="sm">
                      Entrar
                    </ButtonLink>
                    <ButtonLink to="/registar" size="sm">
                      Criar conta
                    </ButtonLink>
                  </>
                )
              )}
            </div>
            <button
              type="button"
              className="rounded-full p-2.5 md:hidden"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="menu-movel"
              aria-label={open ? 'Fechar menu' : 'Abrir menu'}
            >
              {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
        {open && (
          <nav id="menu-movel" aria-label="Menu móvel" className="flex flex-col gap-1 border-t border-border px-4 py-3 md:hidden">
            <NavLink to="/" end className={link} onClick={close}>
              Espetáculos
            </NavLink>
            {hasRole(user, ...MANAGEMENT_ROLES) && (
              <NavLink to="/gestao" className={link} onClick={close}>
                Gestão
              </NavLink>
            )}
            {hasRole(user, 'BOX_OFFICE') && <NavLink to="/bilheteira" className={link} onClick={close}>Bilheteira</NavLink>}
            {hasRole(user, 'VALIDATOR') && <NavLink to="/scanner" className={link} onClick={close}>Scanner</NavLink>}
            {user?.role === 'CUSTOMER' && <NavLink to="/conta/bilhetes" className={link} onClick={close}>Os meus ingressos</NavLink>}
            {status === 'authenticated' ? (
              <>
                <NavLink to="/conta" className={link} onClick={close}>
                  A minha conta
                </NavLink>
                <button type="button" onClick={onLogout} className="rounded-full px-3 py-2 text-left text-sm text-muted">
                  Sair
                </button>
              </>
            ) : (
              <>
                <NavLink to="/entrar" className={link} onClick={close}>
                  Entrar
                </NavLink>
                <NavLink to="/registar" className={link} onClick={close}>
                  Criar conta
                </NavLink>
              </>
            )}
          </nav>
        )}
      </header>
      <main id="conteudo" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>
      <footer className="border-t border-border py-6 text-center text-sm text-muted">
        © {new Date().getFullYear()} PALCO · Ingressos para espetáculos em Angola
      </footer>
    </div>
  );
}
