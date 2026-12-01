import type { BandId } from './types';

export interface Band {
  id: BandId;
  label: string;
  short: string;
  min: number;
  max: number | null;
  color: string;
}

/**
 * Price bands, keyed off MSRP. Boundaries are [min, max).
 * `msrpCents` stays the source of truth — the band is always recomputable,
 * so changing these numbers never requires a destructive migration.
 */
export const BANDS: readonly Band[] = [
  // A single grey ramp — bands differ by weight, not by hue. Colour is
  // reserved for the one brand accent so the screen stays quiet.
  { id: 'b5', label: 'Under $5', short: '<$5', min: 0, max: 500, color: '#565D66' },
  { id: 'b15', label: '$5–15', short: '$5–15', min: 500, max: 1500, color: '#727A85' },
  { id: 'b25', label: '$15–25', short: '$15–25', min: 1500, max: 2500, color: '#8E96A1' },
  { id: 'b50', label: '$25–50', short: '$25–50', min: 2500, max: 5000, color: '#AAB2BB' },
  { id: 'b100', label: '$50–100', short: '$50–100', min: 5000, max: 10000, color: '#C8CED5' },
  { id: 'b100p', label: '$100+', short: '$100+', min: 10000, max: null, color: '#F2F5F7' },
];

const BAND_MAP = new Map(BANDS.map((b) => [b.id, b]));

export const bandById = (id: BandId): Band | undefined => BAND_MAP.get(id);

export function bandFor(msrpCents: number | null | undefined): BandId {
  if (msrpCents == null || msrpCents < 0) return 'unpriced';
  for (const b of BANDS) {
    if (msrpCents >= b.min && (b.max == null || msrpCents < b.max)) return b.id;
  }
  return 'b100p';
}

export const bandColor = (id: BandId): string =>
  bandById(id)?.color ?? '#5C646C';

export const bandLabel = (id: BandId): string =>
  bandById(id)?.label ?? 'Unpriced';

/** Cents → "29.99". Money never leaves the domain as a float. */
export const fmtMoney = (cents: number | null | undefined): string =>
  cents == null ? '—' : (cents / 100).toFixed(2);

/** Cents → "12,480.00" — grouped, for totals where magnitude must read fast. */
export const fmtMoneyFull = (cents: number | null | undefined): string =>
  cents == null
    ? '—'
    : (cents / 100).toLocaleString('en-CA', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
