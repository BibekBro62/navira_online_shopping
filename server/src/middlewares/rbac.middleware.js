import { ROLE_VALUES } from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';

/**
 * Role-based access control factory. Must run AFTER `protect`, which
 * guarantees req.user is a fresh database record (role/block status current).
 *
 * Usage:
 *   router.post('/products', protect, authorize('admin', 'superadmin'), handler)
 */
export function authorize(...allowedRoles) {
  if (allowedRoles.length === 0) {
    throw new TypeError('authorize() requires at least one allowed role');
  }
  for (const role of allowedRoles) {
    if (!ROLE_VALUES.includes(role)) {
      throw new TypeError(`authorize(): unknown role "${role}"`);
    }
  }

  return (req, res, next) => {
    if (!req.user) {
      return next(AppError.unauthorized('Authentication required. Please log in.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        AppError.forbidden(
          `Access denied. This action requires one of: ${allowedRoles.join(', ')}`,
        ),
      );
    }
    return next();
  };
}

export default authorize;
