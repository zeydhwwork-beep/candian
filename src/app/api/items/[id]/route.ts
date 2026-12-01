import { NextResponse } from 'next/server';

import { bandFor } from '@/domain/pricing';
import type { Condition, ItemStatus } from '@/domain/types';
import { mutateDb } from '@/server/store';

export const dynamic = 'force-dynamic';

const CONDITIONS: Condition[] = ['new', 'open_box', 'used', 'damaged'];
const STATUSES: ItemStatus[] = ['in_stock', 'reserved', 'sold', 'returned'];

const isCents = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0;

interface PatchBody {
  msrpCents?: unknown;
  priceCents?: unknown;
  category?: unknown;
  condition?: unknown;
  status?: unknown;
  quantity?: unknown;
}

/**
 * PATCH /api/items/:id — the operator correcting what the scanner guessed.
 * Band is recomputed from MSRP on every write, never trusted from the client.
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as PatchBody | null;

  if (!body) {
    return NextResponse.json({ error: 'invalid body' }, { status: 400 });
  }

  const result = await mutateDb((db) => {
    const item = db.items.find((i) => i.id === id);
    if (!item) return null;

    if ('msrpCents' in body) {
      item.msrpCents = isCents(body.msrpCents) ? body.msrpCents : null;
      item.band = bandFor(item.msrpCents);
    }
    if ('priceCents' in body) {
      item.priceCents = isCents(body.priceCents) ? body.priceCents : null;
    }
    if (typeof body.category === 'string' && body.category.trim()) {
      item.category = body.category.trim();
    }
    if (
      typeof body.condition === 'string' &&
      CONDITIONS.includes(body.condition as Condition)
    ) {
      item.condition = body.condition as Condition;
    }
    if (
      typeof body.status === 'string' &&
      STATUSES.includes(body.status as ItemStatus)
    ) {
      item.status = body.status as ItemStatus;
    }
    if (
      typeof body.quantity === 'number' &&
      Number.isInteger(body.quantity) &&
      body.quantity >= 1 &&
      body.quantity <= 999
    ) {
      item.quantity = body.quantity;
    }

    item.updatedAt = new Date().toISOString();
    const product = db.products.find((p) => p.id === item.productId);
    return product ? { item, product } : null;
  });

  if (!result) {
    return NextResponse.json({ error: 'item not found' }, { status: 404 });
  }

  return NextResponse.json(result);
}
