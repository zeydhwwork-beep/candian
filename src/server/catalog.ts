import { canonical } from '@/domain/identifiers';
import type { Product } from '@/domain/types';

/**
 * Demo catalogue. Used only when KEEPA_API_KEY is absent.
 *
 * These ASINs are fictional. Every response built from this file is flagged
 * `demo: true` so the UI can label it — demo data must never be mistaken for
 * a real Amazon match.
 */
interface Seed {
  asin: string;
  codes: string[];
  title: string;
  brand: string;
  description: string;
  emoji: string;
  category: string;
  msrpCents: number;
  marketCents: number;
}

const SEEDS: Seed[] = [
  {
    asin: 'B0DEMO0042',
    codes: ['012345678905', 'B0DEMO0042'],
    title: 'Anker 20W USB-C Wall Charger, White',
    brand: 'Anker',
    description: 'Compact 20W USB-C power adapter with PowerIQ 3.0. Foldable prongs.',
    emoji: '🔌',
    category: 'Electronics',
    msrpCents: 2999,
    marketCents: 2649,
  },
  {
    asin: 'B0DEMO0117',
    codes: ['X00DEMO123', 'B0DEMO0117'],
    title: 'Ninja Fit Compact Personal Blender, 700W',
    brand: 'Ninja',
    description: '700-watt personal blender with two 16 oz cups and to-go lids.',
    emoji: '🥤',
    category: 'Appliances',
    msrpCents: 8999,
    marketCents: 7420,
  },
  {
    asin: 'B0DEMO0203',
    codes: ['LPNRR8821337', 'B0DEMO0203'],
    title: 'Stanley Quencher H2.0 Tumbler 40oz, Rose Quartz',
    brand: 'Stanley',
    description: 'Double-wall vacuum insulated tumbler with FlowState lid and handle.',
    emoji: '🥤',
    category: 'Home & Kitchen',
    msrpCents: 5995,
    marketCents: 5499,
  },
  {
    asin: 'B0DEMO0311',
    codes: ['008888860011', 'B0DEMO0311'],
    title: 'LEGO City Fire Station 60320 Building Set',
    brand: 'LEGO',
    description: '540-piece fire station set with truck, helicopter and 5 minifigures.',
    emoji: '🧱',
    category: 'Toys & Games',
    msrpCents: 7999,
    marketCents: 7450,
  },
  {
    asin: 'B0DEMO0425',
    codes: ['007790001234', 'B0DEMO0425'],
    title: 'JBL Go 3 Portable Bluetooth Speaker, Blue',
    brand: 'JBL',
    description: 'Ultra-portable IP67 waterproof speaker with 5 hours of playtime.',
    emoji: '🔊',
    category: 'Electronics',
    msrpCents: 4995,
    marketCents: 4180,
  },
  {
    asin: 'B0DEMO0530',
    codes: ['004900001234', 'B0DEMO0530'],
    title: 'CeraVe Moisturizing Cream 19 oz Tub',
    brand: 'CeraVe',
    description: 'Daily moisturizer with three essential ceramides and hyaluronic acid.',
    emoji: '🧴',
    category: 'Beauty',
    msrpCents: 1999,
    marketCents: 1740,
  },
  {
    asin: 'B0DEMO0644',
    codes: ['X00DEMO778', 'B0DEMO0644'],
    title: 'Dyson V8 Origin Cordless Vacuum Cleaner',
    brand: 'Dyson',
    description: 'Cordless stick vacuum, 40 minutes runtime, includes crevice tool.',
    emoji: '🧹',
    category: 'Appliances',
    msrpCents: 37999,
    marketCents: 32900,
  },
  {
    asin: 'B0DEMO0751',
    codes: ['008100001234', 'B0DEMO0751'],
    title: 'Hydro Flask 32oz Wide Mouth Bottle',
    brand: 'Hydro Flask',
    description: 'Insulated stainless steel bottle, TempShield double wall, 32 oz.',
    emoji: '🍶',
    category: 'Outdoor',
    msrpCents: 4495,
    marketCents: 3995,
  },
  {
    asin: 'B0DEMO0862',
    codes: ['009786001234', 'B0DEMO0862'],
    title: 'Logitech MX Master 3S Wireless Mouse',
    brand: 'Logitech',
    description: '8K DPI optical sensor, quiet clicks, USB-C charging, Bluetooth.',
    emoji: '🖱️',
    category: 'Computers',
    msrpCents: 12999,
    marketCents: 10999,
  },
  {
    asin: 'B0DEMO0973',
    codes: ['003700001234', 'B0DEMO0973'],
    title: 'Febreze Air Freshener Spray, 2-Pack',
    brand: 'Febreze',
    description: 'Odor-eliminating air freshener, Linen & Sky, two 8.8 oz cans.',
    emoji: '🌿',
    category: 'Household',
    msrpCents: 849,
    marketCents: 799,
  },
  {
    asin: 'B0DEMO1084',
    codes: ['X00DEMO990', 'B0DEMO1084'],
    title: 'Melissa & Doug Wooden Shape Sorting Cube',
    brand: 'Melissa & Doug',
    description: 'Classic wooden shape sorter with 12 chunky blocks. Ages 2+.',
    emoji: '🧸',
    category: 'Toys & Games',
    msrpCents: 1499,
    marketCents: 1320,
  },
  {
    asin: 'B0DEMO1195',
    codes: ['006990001234', 'B0DEMO1195'],
    title: 'Instant Pot Duo 6-Quart Electric Pressure Cooker',
    brand: 'Instant Pot',
    description: '7-in-1 multi-use pressure cooker, 6 qt, stainless steel inner pot.',
    emoji: '🍲',
    category: 'Appliances',
    msrpCents: 12999,
    marketCents: 9800,
  },
  {
    asin: 'B0DEMO1206',
    codes: ['003540001234', 'B0DEMO1206'],
    title: 'Rubbermaid Cleverstore Storage Bin, 14 Qt',
    brand: 'Rubbermaid',
    description: 'Clear storage bin with snap lid, stackable, 14 quart capacity.',
    emoji: '🗃️',
    category: 'Household',
    msrpCents: 399,
    marketCents: 350,
  },
  {
    asin: 'B0DEMO1317',
    codes: ['X00DEMO330', 'B0DEMO1317'],
    title: 'Hanes Crew Socks, 6-Pack, White',
    brand: 'Hanes',
    description: 'Cushioned crew socks with moisture-wicking yarn, size 6–12.',
    emoji: '🧦',
    category: 'Clothing',
    msrpCents: 1899,
    marketCents: 1499,
  },
];

export function seedProducts(now = new Date().toISOString()): Product[] {
  return SEEDS.map((s, i) => ({
    id: `prod_${String(i + 1).padStart(3, '0')}`,
    asin: s.asin,
    title: s.title,
    brand: s.brand,
    description: s.description,
    emoji: s.emoji,
    imageUrl: null,
    category: s.category,
    msrpCents: s.msrpCents,
    marketCents: s.marketCents,
    currency: 'CAD' as const,
    codes: s.codes.map(canonical),
    source: 'demo' as const,
    createdAt: now,
  }));
}

/** Codes the "Scan" button cycles through, so the demo always resolves. */
export const DEMO_SCAN_CODES = SEEDS.map((s) => s.codes[0]);
