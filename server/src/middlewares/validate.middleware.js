import { AppError } from '../utils/AppError.js';

/**
 * Zod request-validation middleware.
 *
 * Usage:
 *   router.post('/login', validate({ body: loginSchema }), handler)
 *   router.patch('/x/:id', validate({ params: idParamsSchema, body: updateSchema }), handler)
 *
 * Parsed/coerced/stripped values are exposed via `req.validated.{body,query,params}`
 * (req.query is a getter in Express 5, so query replaces are not assigned back;
 * req.body IS replaced with the sanitized parse result). Unknown keys are
 * stripped by Zod — this is also the mass-assignment guard (clients cannot
 * smuggle `role`, `isBlocked`, … through a body schema that omits them).
 * Zod failures are forwarded to the global error handler as 422 +
 * [{ field, message }] entries.
 */
export function validate(schemas = {}) {
  const { body, query, params } = schemas;
  if (!body && !query && !params) {
    throw new TypeError('validate() requires at least one of { body, query, params }');
  }

  return (req, res, next) => {
    try {
      const validated = {};
      if (body) {
        validated.body = body.parse(req.body ?? {});
        req.body = validated.body;
      }
      if (query) {
        validated.query = query.parse(req.query ?? {});
      }
      if (params) {
        validated.params = params.parse(req.params ?? {});
      }
      req.validated = validated;
      return next();
    } catch (err) {
      if (err && Array.isArray(err.issues)) {
        const errors = err.issues.map((issue) => ({
          field: issue.path.length > 0 ? issue.path.join('.') : 'body',
          message: issue.message,
        }));
        return next(AppError.unprocessable('Validation failed', errors));
      }
      return next(err);
    }
  };
}

export default validate;
