import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';

import { bandFor } from '@/domain/pricing';
import type {
  Condition,
  InventoryItem,
  ItemView,
  Stats,
} from '@/domain/types';
import { mutateDb, nextSku, readDb } from '@/server/store';

export const dynamic = 'force-dynamic';

const CONDITIONS: Condition[] = ['new', 'open_box', 'used', 'damaged'];

const isCents = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0;

const isQty = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 999;

export async function GET() {
  const db = await readDb();
  const byId = new Map(db.products.map((p) => [p.id, p]));

  const items: ItemView[] = db.items
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .flatMap((item) => {
      const product = byId.get(item.productId);
      return product ? [{ item, product }] : [];
    });

  const today = new Date().toISOString().slice(0, 10);

  const stats: Stats = {
    totalItems: db.items.length,
    totalUnits: db.items.reduce((n, i) => n + i.quantity, 0),
    totalValueCents: db.items.reduce(
      (n, i) => n + (i.msrpCents ?? 0) * i.quantity,
      0,
    ),
    todayItems: db.items.filter((i) => i.createdAt.slice(0, 10) === today)
      .length,
  };

  return NextResponse.json({ items, stats });
}

interface CreateBody {
  productId?: unknown;
  msrpCents?: unknown;
  priceCents?: unknown;
  category?: unknown;
  condition?: unknown;
  quantity?: unknown;
}

/** POST /api/items — turn a confirmed scan into an inventory row. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as CreateBody | null;

  if (!body || typeof body.productId !== 'string') {
    return NextResponse.json(
      { error: 'productId is required' },
      { status: 400 },
    );
  }

  const condition: Condition =
    typeof body.condition === 'string' &&
    CONDITIONS.includes(body.condition as Condition)
      ? (body.condition as Condition)
      : 'new';

  const quantity = isQty(body.quantity) ? body.quantity : 1;
  const msrpCents = isCents(body.msrpCents) ? body.msrpCents : null;
  const priceCents = isCents(body.priceCents) ? body.priceCents : null;

  const created = await mutateDb((db) => {
    const product = db.products.find((p) => p.id === body.productId);
    if (!product) return null;

    const now = new Date().toISOString();
    const category =
      typeof body.category === 'string' && body.category.trim()
        ? body.category.trim()
        : product.category;

    const item: InventoryItem = {
      id: randomUUID(),
      sku: nextSku(db),
      productId: product.id,
      msrpCents,
      priceCents,
      category,
      band: bandFor(msrpCents),
      condition,
      quantity,
      status: 'in_stock',
      createdAt: now,
      updatedAt: now,
    };

    db.items.push(item);
    return { item, product };
  });

  if (!created) {
    return NextResponse.json({ error: 'product not found' }, { status: 404 });
  }

  return NextResponse.json(created, { status: 201 });
}
