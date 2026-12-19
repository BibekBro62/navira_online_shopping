/**
 * Operational error type carried through services → global error handler.
 * `errors` is an array of { field, message } detail objects (empty for
 * single-message errors) so every API failure matches the contract:
 *   { success: false, message, errors }
 */
export class AppError extends Error {
  constructor(statusCode, message, errors = []) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
    if (Error.captureStackTrace) Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = 'Bad request', errors = []) {
    return new AppError(400, message, errors);
  }

  static unauthorized(message = 'Unauthorized') {
    return new AppError(401, message);
  }

  static forbidden(message = 'Forbidden') {
    return new AppError(403, message);
  }

  static notFound(message = 'Resource not found') {
    return new AppError(404, message);
  }

  static conflict(message = 'Resource already exists', errors = []) {
    return new AppError(409, message, errors);
  }

  static unprocessable(message = 'Validation failed', errors = []) {
    return new AppError(422, message, errors);
  }

  static internal(message = 'Internal server error') {
    return new AppError(500, message);
  }
}

export default AppError;
