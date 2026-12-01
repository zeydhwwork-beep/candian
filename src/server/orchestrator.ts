import { classify } from '@/domain/identifiers';
import type { Product, ScanResult, TraceStep } from '@/domain/types';
import { keepaEnabled, keepaLookup } from './providers';
import { mutateDb, readDb } from './store';

/**
 * The resolver cascade (M0).
 *
 * Tier 0  manifest match      — not attached in M0
 * Tier 1  local catalogue     — free, instant
 * Tier 2  Keepa (CA → US)     — metered, one token
 * Tier 3  FNSKU → ASIN        — needs a vendor; M1
 * Tier 4  OCR / vision        — M2
 * Tier 5  manual picker       — always available
 *
 * Each tier only runs when the previous one missed. Results stream back as a
 * trace so the operator can see *why* a scan resolved, which is what makes
 * mis-scans debuggable instead of mysterious.
 */
export async function resolveScan(rawCode: string): Promise<ScanResult> {
  const code = rawCode.trim();
  const normalized = classify(code);
  const demo = !keepaEnabled();

  const trace: TraceStep[] = [];

  const db = await readDb();

  // ── tier 0: manifest ────────────────────────────────────────────────
  trace.push({
    id: 'manifest',
    name: 'Manifest match',
    state: 'skip',
    ms: 0,
    note: 'no manifest attached',
  });

  // ── tier 1: local catalogue ─────────────────────────────────────────
  const t1 = Date.now();
  const local = db.products.find((p) => p.codes.includes(normalized.value));
  trace.push({
    id: 'catalog',
    name: 'Local catalog',
    state: 'done',
    ms: Date.now() - t1,
    note: local ? 'hit' : 'miss',
  });

  if (local) {
    return {
      code,
      codeType: normalized.type,
      demo,
      notFound: false,
      confidence: local.source === 'demo' ? 0.97 : 0.99,
      vendorError: null,
      trace,
      product: local,
      candidates: [],
    };
  }

  // ── tier 2: Keepa ───────────────────────────────────────────────────
  const t2 = Date.now();
  let remote: Product | null = null;
  let vendorError: string | null = null;

  if (keepaEnabled()) {
    const lookup = await keepaLookup(code);
    const ms = Date.now() - t2;

    if (lookup.status === 'found') {
      remote = lookup.product;
      trace.push({
        id: 'keepa',
        name: 'Keepa · amazon.ca',
        state: 'done',
        ms,
        note: 'matched',
      });

      const fresh = remote;
      await mutateDb((d) => {
        if (!d.products.some((p) => p.id === fresh.id)) d.products.push(fresh);
      });
    } else if (lookup.status === 'miss') {
      trace.push({
        id: 'keepa',
        name: 'Keepa · amazon.ca',
        state: 'done',
        ms,
        note: 'no listing on .ca or .com',
      });
    } else {
      // The vendor failed. Say so — do not dress it up as a missing product.
      vendorError = lookup.reason;
      trace.push({
        id: 'keepa',
        name: 'Keepa · amazon.ca',
        state: 'error',
        ms,
        note: lookup.reason,
      });
    }
  } else {
    trace.push({
      id: 'keepa',
      name: 'Keepa · amazon.ca',
      state: 'skip',
      ms: 0,
      note: 'no API key',
    });
  }

  // ── tier 3/4: FNSKU + vision ────────────────────────────────────────
  trace.push({
    id: 'fnsku',
    name: 'FNSKU → ASIN',
    state: 'skip',
    ms: 0,
    note: normalized.type === 'FNSKU' ? 'vendor not configured' : 'not needed',
  });
  trace.push({
    id: 'vision',
    name: 'OCR / vision fallback',
    state: 'skip',
    ms: 0,
    note: 'no image supplied',
  });

  if (remote) {
    return {
      code,
      codeType: normalized.type,
      demo,
      notFound: false,
      confidence: 0.95,
      vendorError: null,
      trace,
      product: remote,
      candidates: [],
    };
  }

  // ── tier 5: manual ──────────────────────────────────────────────────
  return {
    code,
    codeType: normalized.type,
    demo,
    notFound: true,
    confidence: 0,
    vendorError,
    trace,
    product: null,
    candidates: db.products.slice(0, 12),
  };
}
