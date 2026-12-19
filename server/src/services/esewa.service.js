import crypto from 'node:crypto';

import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { formatPaisa, paisaFromGatewayAmount } from '../utils/money.js';

/**
 * eSewa ePay v2 integration (server-side only — the secret never leaves here).
 *
 * Initiation: the signed message is
 *   total_amount=<amount>,transaction_uuid=<uuid>,product_code=<merchant>
 * HMAC-SHA256 with ESEWA_SECRET_KEY, Base64-encoded. Field ORDER in the
 * message must match signed_field_names exactly.
 *
 * Verification (never trust the browser redirect alone):
 *   1. Recompute the callback signature from signed_field_names and compare
 *      in constant time.
 *   2. Call the Transaction Status Check API and require status COMPLETE
 *      with EXACT total_amount / transaction_uuid / product_code matches.
 */

const SIGNED_FIELD_NAMES = ['total_amount', 'transaction_uuid', 'product_code'];

function signMessage(message) {
  return crypto
    .createHmac('sha256', env.ESEWA_SECRET_KEY)
    .update(message)
    .digest('base64');
}

export function buildSignedPayload({ totalAmountPaisa, transactionUuid }) {
  const amount = formatPaisa(totalAmountPaisa);
  const message =
    `total_amount=${amount},transaction_uuid=${transactionUuid},` +
    `product_code=${env.ESEWA_MERCHANT_CODE}`;
  return {
    amount,
    transaction_uuid: transactionUuid,
    product_code: env.ESEWA_MERCHANT_CODE,
    signed_field_names: SIGNED_FIELD_NAMES.join(','),
    signature: signMessage(message),
  };
}

export function decodeCallbackData(data) {
  try {
    const parsed = JSON.parse(Buffer.from(String(data), 'base64').toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Callback payload is not an object');
    }
    return parsed;
  } catch {
    throw AppError.badRequest('Invalid eSewa callback data');
  }
}

export function verifyCallbackSignature(decoded) {
  const fieldNames = String(decoded?.signed_field_names || '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  if (fieldNames.length === 0 || !decoded?.signature) return false;

  const message = fieldNames.map((field) => `${field}=${decoded[field] ?? ''}`).join(',');
  const expected = Buffer.from(signMessage(message));
  const received = Buffer.from(String(decoded.signature));
  if (expected.length !== received.length) return false;
  return crypto.timingSafeEqual(expected, received);
}

/** eSewa Transaction Status Check API (the authoritative payment proof). */
export async function checkTransactionStatus({ transactionUuid, totalAmountPaisa }) {
  const url = new URL(env.ESEWA_STATUS_URL);
  url.searchParams.set('product_code', env.ESEWA_MERCHANT_CODE);
  url.searchParams.set('total_amount', formatPaisa(totalAmountPaisa));
  url.searchParams.set('transaction_uuid', transactionUuid);

  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    throw new AppError(502, `eSewa status check request failed: ${err?.message || 'network error'}`);
  }
  if (!response.ok) {
    throw new AppError(502, `eSewa status check failed (HTTP ${response.status})`);
  }
  return response.json();
}

export function isCompletedTransaction(statusData, { transactionUuid, totalAmountPaisa }) {
  if (!statusData || statusData.status !== 'COMPLETE') return false;
  // The status API signs its response too — when present, it must verify.
  if (statusData.signature && statusData.signed_field_names) {
    if (!verifyCallbackSignature(statusData)) return false;
  }
  return (
    String(statusData.transaction_uuid) === String(transactionUuid) &&
    String(statusData.product_code) === env.ESEWA_MERCHANT_CODE &&
    paisaFromGatewayAmount(statusData.total_amount) === totalAmountPaisa
  );
}

// Service object: order.service calls esewaService.* so the gateway can be
// stubbed in tests without touching the real UAT/production endpoints.
export const esewaService = {
  buildSignedPayload,
  decodeCallbackData,
  verifyCallbackSignature,
  checkTransactionStatus,
  isCompletedTransaction,
  signMessage,
};
export default esewaService;
