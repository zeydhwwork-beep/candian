import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

import { bandFor } from '@/domain/pricing';
import type { InventoryItem, Product } from '@/domain/types';
import { seedProducts } from './catalog';

export interface DB {
  seq: number;
  products: Product[];
  items: InventoryItem[];
}

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let cache: DB | null = null;

/** Serialises every write so two concurrent saves can't clobber each other. */
let queue: Promise<unknown> = Promise.resolve();

function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function seedDb(): DB {
  const products = seedProducts();
  const now = Date.now();

  const items: InventoryItem[] = products.slice(0, 9).map((p, i) => {
    const createdAt = new Date(now - (9 - i) * 7 * 60 * 1000).toISOString();
    return {
      id: randomUUID(),
      sku: `MCS-${String(39 + i).padStart(6, '0')}`,
      productId: p.id,
      msrpCents: p.msrpCents,
      priceCents: null,
      category: p.category,
      band: bandFor(p.msrpCents),
      condition: 'new',
      quantity: [1, 2, 1, 1, 3, 1, 2, 1, 1][i] ?? 1,
      status: 'in_stock',
      createdAt,
      updatedAt: createdAt,
    };
  });

  return { seq: 48, products, items };
}

async function persist(db: DB): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tmp, DB_FILE); // atomic replace
}

export async function readDb(): Promise<DB> {
  if (cache) return cache;

  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    cache = JSON.parse(raw) as DB;
    return cache;
  } catch {
    const fresh = seedDb();
    cache = fresh;
    await persist(fresh);
    return fresh;
  }
}

/** Every write goes through here. Returns whatever `fn` returns. */
export function mutateDb<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  return serialize(async () => {
    const db = await readDb();
    const result = await fn(db);
    await persist(db);
    return result;
  });
}

export function nextSku(db: DB): string {
  db.seq += 1;
  return `MCS-${String(db.seq).padStart(6, '0')}`;
}
