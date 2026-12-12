import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const login = vi.fn();
vi.mock('@/context/AuthContext.jsx', () => ({ useAuth: () => ({ status: 'anonymous', login }) }));

import LoginPage from './LoginPage.jsx';

const setup = () =>
  render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>,
  );

beforeEach(() => login.mockReset());

describe('LoginPage', () => {
  it('mostra erros de validação sem chamar a API', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('Indique o email')).toBeInTheDocument();
    expect(screen.getByText('Indique a palavra-passe')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('envia o email normalizado e a palavra-passe', async () => {
    login.mockResolvedValue({});
    setup();
    await userEvent.type(screen.getByLabelText('Email'), '  Ana@Exemplo.AO ');
    await userEvent.type(screen.getByLabelText('Palavra-passe'), 'Senha1234');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(login).toHaveBeenCalledWith('ana@exemplo.ao', 'Senha1234'));
  });

  it('mostra a mensagem de erro devolvida pela API', async () => {
    login.mockRejectedValue({ response: { status: 401, data: { error: { message: 'Email ou palavra-passe incorretos' } } } });
    setup();
    await userEvent.type(screen.getByLabelText('Email'), 'ana@exemplo.ao');
    await userEvent.type(screen.getByLabelText('Palavra-passe'), 'errada');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email ou palavra-passe incorretos');
  });
});
