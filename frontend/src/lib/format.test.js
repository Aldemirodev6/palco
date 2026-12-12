import { describe, it, expect } from 'vitest';
import { bpsToPercent, formatKz, fromLocalInput, toLocalInput } from './format.js';

describe('formatKz', () => {
  it('formata inteiros em Kz com separador de milhares', () => {
    expect(formatKz(15000)).toMatch(/^15\D?000 Kz$/);
    expect(formatKz(0)).toBe('0 Kz');
    expect(formatKz(800)).toBe('800 Kz');
  });
  it('mostra travessão quando não há valor', () => {
    expect(formatKz(null)).toBe('—');
    expect(formatKz(undefined)).toBe('—');
  });
});

describe('datas em campos datetime-local', () => {
  it('converte ida e volta sem perder o instante', () => {
    const iso = '2026-12-20T18:30:00.000Z';
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
  });
  it('trata valores vazios', () => {
    expect(toLocalInput(null)).toBe('');
    expect(fromLocalInput('')).toBeNull();
  });
});

describe('bpsToPercent', () => {
  it('converte pontos-base em percentagem', () => {
    expect(bpsToPercent(300)).toMatch(/^3%$/);
    expect(bpsToPercent(0)).toBe('0%');
  });
});
