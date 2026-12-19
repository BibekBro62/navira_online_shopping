/**
 * Money boundary helpers. Storage/API amounts are integer PAISA; humans and
 * the eSewa gateway speak NPR decimal strings. All conversion funnels
 * through here so rounding rules exist exactly once.
 */

/** NPR major units (env config, admin input) → integer paisa. */
export function toPaisa(nprMajor) {
  const value = Number(nprMajor);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid NPR amount: ${nprMajor}`);
  }
  return Math.round(value * 100);
}

/**
 * Integer paisa → gateway decimal string with exactly two decimals,
 * built with integer arithmetic (no float formatting surprises):
 * 149900 → "1499.00", 60 → "0.60".
 */
export function formatPaisa(paisa) {
  if (!Number.isInteger(paisa)) {
    throw new Error(`formatPaisa expects integer paisa, received: ${paisa}`);
  }
  const sign = paisa < 0 ? '-' : '';
  const abs = Math.abs(paisa);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** Gateway decimal string ("1499.00") → integer paisa; null when unparseable. */
export function paisaFromGatewayAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  return Math.round(amount * 100);
}
