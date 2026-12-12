/** Erro de aplicação com código HTTP e código máquina estável. */
export class AppError extends Error {
  constructor(message, { status = 500, code = 'INTERNAL_ERROR', details } = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message = 'Pedido inválido', details) =>
  new AppError(message, { status: 400, code: 'BAD_REQUEST', details });
export const unauthorized = (message = 'Não autenticado') =>
  new AppError(message, { status: 401, code: 'UNAUTHORIZED' });
export const forbidden = (message = 'Sem permissão') =>
  new AppError(message, { status: 403, code: 'FORBIDDEN' });
export const notFound = (message = 'Recurso não encontrado') =>
  new AppError(message, { status: 404, code: 'NOT_FOUND' });
export const conflict = (message = 'Conflito', details) =>
  new AppError(message, { status: 409, code: 'CONFLICT', details });
