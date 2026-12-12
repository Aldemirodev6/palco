/** Express 4 não captura erros de handlers async: este wrapper encaminha-os para o errorHandler. */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export const isUniqueViolation = (err) => err?.code === 'P2002';
