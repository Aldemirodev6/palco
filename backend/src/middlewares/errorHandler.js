import { AppError, notFound } from '../shared/errors.js';

export function notFoundHandler(req, _res, next) {
  next(notFound(`Rota não encontrada: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  // Corpo JSON malformado vindo do express.json()
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'JSON inválido no corpo do pedido' },
    });
  }

  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
  }

  req.log?.error({ err }, 'Erro não tratado');
  // Nunca expor detalhes internos ao cliente.
  return res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor' },
  });
}
