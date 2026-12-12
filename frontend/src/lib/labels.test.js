import { describe, it, expect } from 'vitest';
import { EVENT_ACTIONS, EVENT_STATUS } from './labels.js';

describe('ações de estado do evento', () => {
  it('cobrem todos os estados e arquivado é final', () => {
    expect(Object.keys(EVENT_ACTIONS).sort()).toEqual(Object.keys(EVENT_STATUS).sort());
    expect(EVENT_ACTIONS.ARCHIVED).toEqual([]);
  });
  it('rascunho só publica ou arquiva; não encerra vendas', () => {
    expect(EVENT_ACTIONS.DRAFT.map((a) => a.to)).toEqual(['PUBLISHED', 'ARCHIVED']);
  });
  it('vendas encerradas podem reabrir', () => {
    expect(EVENT_ACTIONS.SALES_CLOSED.map((a) => a.to)).toContain('PUBLISHED');
  });
});
