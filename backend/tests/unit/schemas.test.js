import { describe, it, expect } from 'vitest';
import { passwordSchema, emailSchema } from '../../src/shared/schemas.js';
import { slugify } from '../../src/shared/slug.js';
import { registerBody } from '../../src/modules/auth/auth.schemas.js';

describe('passwordSchema', () => {
  it.each(['curta1', 'semnumeros', '12345678', 'a'.repeat(73) + '1'])('rejeita %s', (pw) => {
    expect(passwordSchema.safeParse(pw).success).toBe(false);
  });
  it('aceita palavra-passe com letras e números', () => {
    expect(passwordSchema.safeParse('Senha1234').success).toBe(true);
  });
});

describe('emailSchema', () => {
  it('normaliza para minúsculas e remove espaços', () => {
    expect(emailSchema.parse('  Ana@Exemplo.AO ')).toBe('ana@exemplo.ao');
  });
  it('rejeita emails inválidos', () => {
    expect(emailSchema.safeParse('sem-arroba').success).toBe(false);
  });
});

describe('registerBody', () => {
  it('ignora campos não permitidos, como role', () => {
    const parsed = registerBody.parse({ name: 'Ana', email: 'a@b.co', password: 'Senha1234', role: 'ADMIN' });
    expect(parsed.role).toBeUndefined();
  });
});

describe('slugify', () => {
  it('remove acentos e símbolos', () => {
    expect(slugify('Companhia de Artes Horizonte — Njinga Mbande!')).toBe('companhia-de-artes-horizonte-njinga-mbande');
  });
});
