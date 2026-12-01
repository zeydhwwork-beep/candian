/**
 * Domain types. No I/O, no framework imports — this file is safe to use
 * anywhere, including in the browser bundle.
 */

export type CodeType = 'GTIN' | 'ASIN' | 'FNSKU' | 'LPN' | 'UNKNOWN';

export interface NormalizedCode {
  raw: string;
  type: CodeType;
  /** Canonical form: GTIN-14 for numbers, uppercase otherwise. */
  value: string;
  /** False when a GTIN check digit fails. */
  valid: boolean;
}

export type Condition = 'new' | 'open_box' | 'used' | 'damaged';

export type ItemStatus = 'in_stock' | 'reserved' | 'sold' | 'returned';

export type BandId =
  | 'b5'
  | 'b15'
  | 'b25'
  | 'b50'
  | 'b100'
  | 'b100p'
  | 'unpriced';

export interface Product {
  id: string;
  asin: string | null;
  title: string;
  brand: string;
  description: string;
  /** Emoji placeholder until real image URLs land in M1. */
  emoji: string;
  imageUrl: string | null;
  category: string;
  msrpCents: number | null;
  marketCents: number | null;
  currency: 'CAD' | 'USD';
  /** Every code that resolves to this product, canonicalised. */
  codes: string[];
  source: 'keepa' | 'manifest' | 'manual' | 'demo';
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  productId: string;
  msrpCents: number | null;
  priceCents: number | null;
  category: string;
  band: BandId;
  condition: Condition;
  quantity: number;
  status: ItemStatus;
  createdAt: string;
  updatedAt: string;
}

/** An item joined with its product — what the API returns to the client. */
export interface ItemView {
  item: InventoryItem;
  product: Product;
}

export type TraceState = 'done' | 'skip' | 'error';

export interface TraceStep {
  id: string;
  name: string;
  state: TraceState;
  ms: number;
  note?: string;
}

export interface ScanResult {
  code: string;
  codeType: CodeType;
  /** True when data is fictional — never show demo data as if it were real. */
  demo: boolean;
  notFound: boolean;
  confidence: number;
  /** Set when a vendor failed, so "no match" is never confused with "no key". */
  vendorError: string | null;
  trace: TraceStep[];
  product: Product | null;
  /** Alternatives for the manual picker. */
  candidates: Product[];
}

export interface Stats {
  totalItems: number;
  totalUnits: number;
  totalValueCents: number;
  todayItems: number;
}

/* ── analytics ─────────────────────────────────────────────── */

export interface Aggregate {
  items: number;
  units: number;
  valueCents: number;
}

export interface BandAggregate extends Aggregate {
  band: BandId;
}

export interface CategoryAggregate extends Aggregate {
  category: string;
}

export interface AgingBucket extends Aggregate {
  bucket: string;
}

export interface DayPoint {
  date: string;
  units: number;
}

export interface TopItem {
  sku: string;
  title: string;
  emoji: string;
  valueCents: number;
  quantity: number;
}

export interface Analytics {
  totals: Aggregate & {
    avgUnitValueCents: number;
    categories: number;
    oldestDays: number;
  };
  byBand: BandAggregate[];
  byCategory: CategoryAggregate[];
  aging: AgingBucket[];
  last14: DayPoint[];
  topItems: TopItem[];
}
