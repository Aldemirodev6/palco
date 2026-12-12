import { describe, it, expect } from 'vitest';
import { canManageUser, creatableRoles, assertRoleCompany } from '../../src/shared/permissions.js';

const admin = { id: 'a', role: 'ADMIN', companyId: null };
const manager = { id: 'm', role: 'EVENT_MANAGER', companyId: 'c1' };
const cashier = { id: 'b', role: 'BOX_OFFICE', companyId: 'c1' };

describe('creatableRoles', () => {
  it('administrador cria todos os perfis de staff e administradores', () => {
    expect(creatableRoles(admin)).toEqual(['ADMIN', 'EVENT_MANAGER', 'BOX_OFFICE', 'VALIDATOR']);
  });
  it('gestor só cria bilheteira e validador', () => {
    expect(creatableRoles(manager)).toEqual(['BOX_OFFICE', 'VALIDATOR']);
  });
  it('restantes perfis não criam ninguém', () => {
    expect(creatableRoles(cashier)).toEqual([]);
    expect(creatableRoles({ role: 'CUSTOMER' })).toEqual([]);
  });
});

describe('canManageUser', () => {
  it('administrador gere qualquer utilizador', () => {
    expect(canManageUser(admin, { role: 'EVENT_MANAGER', companyId: 'x' })).toBe(true);
  });
  it('gestor gere bilheteira/validador da sua companhia', () => {
    expect(canManageUser(manager, { role: 'BOX_OFFICE', companyId: 'c1' })).toBe(true);
    expect(canManageUser(manager, { role: 'VALIDATOR', companyId: 'c1' })).toBe(true);
  });
  it('gestor não gere outra companhia, outros gestores nem clientes', () => {
    expect(canManageUser(manager, { role: 'BOX_OFFICE', companyId: 'c2' })).toBe(false);
    expect(canManageUser(manager, { role: 'EVENT_MANAGER', companyId: 'c1' })).toBe(false);
    expect(canManageUser(manager, { role: 'CUSTOMER', companyId: null })).toBe(false);
  });
  it('bilheteira não gere ninguém', () => {
    expect(canManageUser(cashier, { role: 'VALIDATOR', companyId: 'c1' })).toBe(false);
  });
});

describe('assertRoleCompany', () => {
  it('exige companhia para staff e proíbe para ADMIN', () => {
    expect(() => assertRoleCompany('BOX_OFFICE', null)).toThrow();
    expect(() => assertRoleCompany('ADMIN', 'c1')).toThrow();
    expect(() => assertRoleCompany('ADMIN', null)).not.toThrow();
    expect(() => assertRoleCompany('VALIDATOR', 'c1')).not.toThrow();
  });
});
