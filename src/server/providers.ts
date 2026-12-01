import type { Product } from '@/domain/types';

/**
 * Keepa adapter.
 *
 * Keepa accepts ASIN, UPC/EAN and ISBN on /product, so a UPC never needs a
 * second round trip. Token cost is per product, which is why the production
 * design batches up to 100 codes per request — see SYSTEM-DESIGN.md §6.2.
 */

const CA = 6; // amazon.ca
const US = 1; // amazon.com — fallback for US-only ASINs

interface KeepaProduct {
  asin?: string;
  title?: string;
  brand?: string;
  manufacturer?: string;
  description?: string;
  imagesCSV?: string;
  listPrice?: number;
  stats?: { current?: number[] };
  categoryTree?: { name?: string }[];
}

/**
 * Three outcomes, not two. Collapsing "the key is wrong" into "no match" is
 * how an expired subscription silently looks like a data problem.
 */
export type KeepaResult =
  | { status: 'found'; product: Product }
  | { status: 'miss' }
  | { status: 'error'; reason: string };

export const keepaEnabled = (): boolean => Boolean(process.env.KEEPA_API_KEY);

const stripHtml = (s: string): string =>
  s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const cents = (n: number | undefined): number | null =>
  typeof n === 'number' && n > 0 ? n : null;

function toProduct(p: KeepaProduct, domain: number): Product {
  const asin = p.asin ?? `unknown-${Date.now()}`;
  const image = p.imagesCSV?.split(',')[0]?.trim();
  const current = p.stats?.current ?? [];

  return {
    id: `keepa_${asin}`,
    asin,
    title: p.title ?? 'Unknown product',
    brand: p.brand ?? p.manufacturer ?? '',
    description: p.description ? stripHtml(p.description).slice(0, 1200) : '',
    emoji: '📦',
    imageUrl: image ? `https://m.media-amazon.com/images/I/${image}` : null,
    category: p.categoryTree?.[0]?.name ?? 'Uncategorized',
    msrpCents: cents(p.listPrice),
    // stats.current[1] is the current NEW price in cents.
    marketCents: cents(current[1]),
    currency: domain === US ? 'USD' : 'CAD',
    codes: [asin.toUpperCase()],
    source: 'keepa',
    createdAt: new Date().toISOString(),
  };
}

type DomainFetch =
  | { ok: true; product: KeepaProduct | null }
  | { ok: false; reason: string };

async function fetchDomain(code: string, domain: number): Promise<DomainFetch> {
  const key = process.env.KEEPA_API_KEY;
  if (!key) return { ok: false, reason: 'no API key' };

  const url = new URL('https://api.keepa.com/product');
  url.searchParams.set('key', key);
  url.searchParams.set('domain', String(domain));
  url.searchParams.set('code', code);
  url.searchParams.set('stats', '1');
  url.searchParams.set('history', '0');
  url.searchParams.set('offers', '0');

  let res: Response;
  try {
    res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
  } catch {
    return { ok: false, reason: 'Keepa unreachable' };
  }

  if (res.status === 401 || res.status === 403) {
    return { ok: false, reason: 'Keepa rejected the API key' };
  }
  if (res.status === 429) {
    return { ok: false, reason: 'Keepa rate limit — out of tokens' };
  }
  if (!res.ok) {
    return { ok: false, reason: `Keepa error ${res.status}` };
  }

  try {
    const data = (await res.json()) as { products?: KeepaProduct[] };
    return { ok: true, product: data.products?.[0] ?? null };
  } catch {
    return { ok: false, reason: 'Keepa sent an unreadable response' };
  }
}

export async function keepaLookup(code: string): Promise<KeepaResult> {
  if (!keepaEnabled()) return { status: 'error', reason: 'no API key' };

  const ca = await fetchDomain(code, CA);
  if (!ca.ok) return { status: 'error', reason: ca.reason };
  if (ca.product) return { status: 'found', product: toProduct(ca.product, CA) };

  // The CA marketplace has no listing — a large share of Canadian liquidation
  // stock is US merch, so retry .com before declaring a miss.
  const us = await fetchDomain(code, US);
  if (!us.ok) return { status: 'error', reason: us.reason };
  if (us.product) return { status: 'found', product: toProduct(us.product, US) };

  return { status: 'miss' };
}
