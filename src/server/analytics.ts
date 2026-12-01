import { BANDS, bandFor } from '@/domain/pricing';
import type {
  AgingBucket,
  Analytics,
  BandAggregate,
  BandId,
  CategoryAggregate,
  DayPoint,
  InventoryItem,
  TopItem,
} from '@/domain/types';
import type { DB } from './store';

const DAY_MS = 86_400_000;

const valueOf = (i: InventoryItem): number => (i.msrpCents ?? 0) * i.quantity;

/**
 * Pure aggregation over the store. No I/O, no framework — so it can be tested
 * directly, and when this moves to Postgres it becomes four GROUP BY queries.
 *
 * Everything is computed from `msrpCents × quantity`. That is *retail* value,
 * not what the stock will sell for. The dashboard applies a recovery rate on
 * top and labels it as an assumption, never as fact.
 */
export function buildAnalytics(db: DB, now = Date.now()): Analytics {
  const byId = new Map(db.products.map((p) => [p.id, p]));
  const rows = db.items.flatMap((item) => {
    const product = byId.get(item.productId);
    return product ? [{ item, product }] : [];
  });

  const units = rows.reduce((n, r) => n + r.item.quantity, 0);
  const valueCents = rows.reduce((n, r) => n + valueOf(r.item), 0);

  const oldestMs = rows.reduce((acc, r) => {
    const t = Date.parse(r.item.createdAt);
    return Number.isFinite(t) ? Math.min(acc, t) : acc;
  }, now);

  /* ── by band ─────────────────────────────────────────────── */
  const bands = new Map<BandId, BandAggregate>();
  for (const b of BANDS) {
    bands.set(b.id, { band: b.id, items: 0, units: 0, valueCents: 0 });
  }
  bands.set('unpriced', { band: 'unpriced', items: 0, units: 0, valueCents: 0 });

  for (const { item } of rows) {
    const agg = bands.get(bandFor(item.msrpCents));
    if (!agg) continue;
    agg.items += 1;
    agg.units += item.quantity;
    agg.valueCents += valueOf(item);
  }

  /* ── by category ─────────────────────────────────────────── */
  const cats = new Map<string, CategoryAggregate>();
  for (const { item } of rows) {
    const key = item.category || 'Uncategorized';
    const agg = cats.get(key) ?? {
      category: key,
      items: 0,
      units: 0,
      valueCents: 0,
    };
    agg.items += 1;
    agg.units += item.quantity;
    agg.valueCents += valueOf(item);
    cats.set(key, agg);
  }

  const byCategory = [...cats.values()].sort(
    (a, b) => b.valueCents - a.valueCents,
  );

  /* ── ageing ──────────────────────────────────────────────── */
  const aging: AgingBucket[] = [
    { bucket: '< 7 days', items: 0, units: 0, valueCents: 0 },
    { bucket: '7–30 days', items: 0, units: 0, valueCents: 0 },
    { bucket: '30+ days', items: 0, units: 0, valueCents: 0 },
  ];

  for (const { item } of rows) {
    const ageDays = (now - Date.parse(item.createdAt)) / DAY_MS;
    const idx = ageDays < 7 ? 0 : ageDays < 30 ? 1 : 2;
    const b = aging[idx];
    b.items += 1;
    b.units += item.quantity;
    b.valueCents += valueOf(item);
  }

  /* ── last 14 days ────────────────────────────────────────── */
  const last14: DayPoint[] = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(now - (13 - i) * DAY_MS).toISOString().slice(0, 10);
    return { date, units: 0 };
  });
  const byDate = new Map(last14.map((d) => [d.date, d]));

  for (const { item } of rows) {
    const point = byDate.get(item.createdAt.slice(0, 10));
    if (point) point.units += item.quantity;
  }

  /* ── most valuable units ─────────────────────────────────── */
  const topItems: TopItem[] = rows
    .slice()
    .sort((a, b) => valueOf(b.item) - valueOf(a.item))
    .slice(0, 5)
    .map(({ item, product }) => ({
      sku: item.sku,
      title: product.title,
      emoji: product.emoji,
      valueCents: valueOf(item),
      quantity: item.quantity,
    }));

  return {
    totals: {
      items: rows.length,
      units,
      valueCents,
      avgUnitValueCents: units ? Math.round(valueCents / units) : 0,
      categories: cats.size,
      oldestDays: rows.length
        ? Math.max(0, Math.floor((now - oldestMs) / DAY_MS))
        : 0,
    },
    byBand: [...bands.values()],
    byCategory,
    aging,
    last14,
    topItems,
  };
}
