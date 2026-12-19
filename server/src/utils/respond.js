/**
 * Success-response contract used by every controller:
 *   { success: true, message, data }
 * (Failures use the matching { success: false, message, errors } shape
 * produced by the global error middleware.)
 */
export function sendSuccess(res, statusCode = 200, message = 'OK', data = null) {
  return res.status(statusCode).json({ success: true, message, data });
}

export default sendSuccess;
