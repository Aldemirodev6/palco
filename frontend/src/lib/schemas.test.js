import { describe, it, expect } from 'vitest';
import { changePasswordSchema, loginSchema, passwordField, registerSchema } from './schemas.js';

describe('passwordField', () => {
  it.each(['curta1', 'semnumeros', '12345678'])('rejeita %s', (pw) => {
    expect(passwordField.safeParse(pw).success).toBe(false);
  });
  it('aceita letras e números com 8+ caracteres', () => {
    expect(passwordField.safeParse('Senha1234').success).toBe(true);
  });
});

describe('loginSchema', () => {
  it('normaliza o email', () => {
    expect(loginSchema.parse({ email: '  Ana@Exemplo.AO ', password: 'x' }).email).toBe('ana@exemplo.ao');
  });
  it('exige email válido', () => {
    expect(loginSchema.safeParse({ email: 'sem-arroba', password: 'x' }).success).toBe(false);
  });
});

describe('registerSchema', () => {
  const valid = { name: 'Ana Teste', email: 'a@b.co', phone: '', password: 'Senha1234', confirm: 'Senha1234' };
  it('aceita dados válidos com telefone vazio', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });
  it('rejeita confirmação diferente e telefone inválido', () => {
    const mismatch = registerSchema.safeParse({ ...valid, confirm: 'Outra1234' });
    expect(mismatch.error.issues[0].path).toEqual(['confirm']);
    expect(registerSchema.safeParse({ ...valid, phone: 'abc' }).success).toBe(false);
  });
});

describe('changePasswordSchema', () => {
  it('valida a nova palavra-passe e a confirmação', () => {
    expect(changePasswordSchema.safeParse({ currentPassword: 'x', newPassword: 'Nova12345', confirm: 'Nova12345' }).success).toBe(true);
    expect(changePasswordSchema.safeParse({ currentPassword: 'x', newPassword: 'fraca', confirm: 'fraca' }).success).toBe(false);
  });
});
