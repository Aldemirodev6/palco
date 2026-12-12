import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const useAuth = vi.fn();
vi.mock('@/context/AuthContext.jsx', () => ({ useAuth: () => useAuth() }));

import { RequireAuth, RequireRole } from './Guards.jsx';

const renderAt = (path, element) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/entrar" element={<p>Página de login</p>} />
        <Route element={element}>
          <Route path="/privada" element={<p>Conteúdo privado</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

describe('RequireAuth', () => {
  it('redireciona anónimos para o login', () => {
    useAuth.mockReturnValue({ status: 'anonymous', user: null });
    renderAt('/privada', <RequireAuth />);
    expect(screen.getByText('Página de login')).toBeInTheDocument();
  });
  it('mostra o conteúdo a quem tem sessão', () => {
    useAuth.mockReturnValue({ status: 'authenticated', user: { role: 'CUSTOMER' } });
    renderAt('/privada', <RequireAuth />);
    expect(screen.getByText('Conteúdo privado')).toBeInTheDocument();
  });
  it('espera enquanto a sessão é retomada', () => {
    useAuth.mockReturnValue({ status: 'loading', user: null });
    renderAt('/privada', <RequireAuth />);
    expect(screen.queryByText('Página de login')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});

describe('RequireRole', () => {
  it('bloqueia perfis sem permissão', () => {
    useAuth.mockReturnValue({ status: 'authenticated', user: { role: 'CUSTOMER' } });
    renderAt('/privada', <RequireRole roles={['ADMIN']} />);
    expect(screen.getByText('Sem permissão')).toBeInTheDocument();
    expect(screen.queryByText('Conteúdo privado')).not.toBeInTheDocument();
  });
  it('deixa passar perfis autorizados', () => {
    useAuth.mockReturnValue({ status: 'authenticated', user: { role: 'EVENT_MANAGER' } });
    renderAt('/privada', <RequireRole roles={['ADMIN', 'EVENT_MANAGER']} />);
    expect(screen.getByText('Conteúdo privado')).toBeInTheDocument();
  });
});
