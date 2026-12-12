export const EVENT_STATUS = {
  DRAFT: { label: 'Rascunho', tone: 'neutral' },
  PUBLISHED: { label: 'Publicado', tone: 'success' },
  SALES_CLOSED: { label: 'Vendas encerradas', tone: 'warning' },
  ARCHIVED: { label: 'Arquivado', tone: 'neutral' },
};
export const SESSION_STATUS = {
  SCHEDULED: { label: 'Agendada', tone: 'success' },
  CANCELLED: { label: 'Cancelada', tone: 'danger' },
  FINISHED: { label: 'Terminada', tone: 'neutral' },
};
export const ROLE_LABEL = {
  ADMIN: 'Administrador',
  EVENT_MANAGER: 'Gestor de eventos',
  BOX_OFFICE: 'Bilheteira',
  VALIDATOR: 'Validador',
  CUSTOMER: 'Cliente',
};
export const SEAT_TYPE_LABEL = { NORMAL: 'Normal', VIP: 'VIP' };

/** Transições de estado do evento (espelham o backend) e o texto do botão de cada uma. */
export const EVENT_ACTIONS = {
  DRAFT: [
    { to: 'PUBLISHED', label: 'Publicar', variant: 'primary' },
    { to: 'ARCHIVED', label: 'Arquivar', variant: 'secondary' },
  ],
  PUBLISHED: [
    { to: 'SALES_CLOSED', label: 'Encerrar vendas', variant: 'secondary' },
    { to: 'DRAFT', label: 'Voltar a rascunho', variant: 'secondary' },
    { to: 'ARCHIVED', label: 'Arquivar', variant: 'secondary' },
  ],
  SALES_CLOSED: [
    { to: 'PUBLISHED', label: 'Reabrir vendas', variant: 'primary' },
    { to: 'ARCHIVED', label: 'Arquivar', variant: 'secondary' },
  ],
  ARCHIVED: [],
};
