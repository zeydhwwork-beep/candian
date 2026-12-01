import type { NormalizedCode } from './types';

const GTIN_LENGTHS = new Set([8, 12, 13, 14]);

/**
 * GS1 mod-10 check digit. Weights alternate 3,1 starting from the rightmost
 * digit of the body (i.e. the digit immediately left of the check digit).
 */
export function gtinCheckDigit(digits: string): number {
  let sum = 0;
  const body = digits.slice(0, -1);
  for (let i = body.length - 1, w = 3; i >= 0; i--, w = w === 3 ? 1 : 3) {
    sum += Number(body[i]) * w;
  }
  return (10 - (sum % 10)) % 10;
}

/** Pad any GTIN to 14 digits so UPC-A, EAN-13 and case codes share a key. */
export const toGtin14 = (digits: string): string => digits.padStart(14, '0');

/**
 * Classify a scanned string.
 *
 * Classification is a HINT that orders the resolver cascade — never a
 * rejection. An `X00…` code that fails to resolve as an FNSKU may still be a
 * perfectly good ASIN from another seller.
 */
export function classify(raw: string): NormalizedCode {
  const s = raw.trim().toUpperCase().replace(/[\s-]/g, '');

  if (s.length > 0 && /^\d+$/.test(s) && GTIN_LENGTHS.has(s.length)) {
    return {
      raw,
      type: 'GTIN',
      value: toGtin14(s),
      valid: gtinCheckDigit(s) === Number(s.at(-1)),
    };
  }

  // Amazon-generated fulfilment SKU: X00 + 7 alphanumerics.
  if (/^X00[0-9A-Z]{7}$/.test(s)) {
    return { raw, type: 'FNSKU', value: s, valid: true };
  }

  // License Plate Number — an inventory-unit label, not a product identifier.
  if (/^LPN/.test(s)) {
    return { raw, type: 'LPN', value: s, valid: true };
  }

  // ASIN and ISBN-10 share a shape; Keepa accepts both.
  if (/^[0-9A-Z]{10}$/.test(s)) {
    return { raw, type: 'ASIN', value: s, valid: true };
  }

  return { raw, type: 'UNKNOWN', value: s, valid: false };
}

/** Canonical form used as the cache key everywhere. */
export function canonical(code: string): string {
  return classify(code).value;
}

export const CODE_LABELS: Record<NormalizedCode['type'], string> = {
  GTIN: 'UPC',
  ASIN: 'ASIN',
  FNSKU: 'FNSKU',
  LPN: 'LPN',
  UNKNOWN: 'CODE',
};
