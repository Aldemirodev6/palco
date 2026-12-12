import { ZodError } from 'zod';
import { badRequest } from '../shared/errors.js';

/**
 * Valida body/query/params com Zod e substitui pelos valores já normalizados.
 * Uso: validate({ body: schema, query: schema, params: schema })
 */
export function validate(schemas) {
  return (req, _res, next) => {
    try {
      for (const part of ['params', 'query', 'body']) {
        if (schemas[part]) req[part] = schemas[part].parse(req[part]);
      }
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        return next(
          badRequest(
            'Dados inválidos',
            err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
          ),
        );
      }
      next(err);
    }
  };
}
