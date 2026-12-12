import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SeatMap } from './SeatMap.jsx';

const seats = [
  { id: 's1', row: 'A', number: 1, type: 'VIP', status: 'AVAILABLE' },
  { id: 's2', row: 'A', number: 2, type: 'VIP', status: 'SOLD' },
  { id: 's3', row: 'B', number: 1, type: 'NORMAL', status: 'HELD' },
  { id: 's4', row: 'B', number: 2, type: 'NORMAL', status: 'AVAILABLE' },
];

describe('SeatMap', () => {
  it('em modo de leitura não mostra botões e descreve cada lugar', () => {
    render(<SeatMap seats={seats} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByLabelText('Fila A, lugar 1, VIP, livre')).toBeInTheDocument();
    expect(screen.getByLabelText('Fila A, lugar 2, VIP, vendido')).toBeInTheDocument();
    expect(screen.getByLabelText('Fila B, lugar 1, Normal, reservado')).toBeInTheDocument();
  });

  it('com onToggle, só os lugares livres são selecionáveis', async () => {
    const onToggle = vi.fn();
    render(<SeatMap seats={seats} onToggle={onToggle} />);
    expect(screen.getAllByRole('button')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: /Fila B, lugar 2/ }));
    expect(onToggle).toHaveBeenCalledWith(expect.objectContaining({ id: 's4' }));
  });

  it('marca os lugares selecionados', () => {
    render(<SeatMap seats={seats} selectedIds={['s1']} onToggle={() => {}} />);
    const btn = screen.getByRole('button', { name: /Fila A, lugar 1.*selecionado/ });
    expect(btn).toHaveAttribute('aria-pressed', 'true');
  });
});
