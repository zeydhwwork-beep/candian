# My Canadian Stock — Intake System

Phone-first inventory intake for a liquidation company. Scan a unit, resolve it to a
real product (ASIN, title, image, description, MSRP, category), confirm, and it lands
in inventory with a price band derived from MSRP.

This is **M0** from `SYSTEM-DESIGN.md`: the barcode path plus manual fallback, wired
end to end against a persistent store with a real UI.

---

## Run it

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. No database, no API keys, no setup — the app seeds itself
on first request and writes to `.data/db.json`.

`npm run build && npm start` for production.

### Connect real Amazon data

```bash
cp .env.example .env.local
# then paste your key
KEEPA_API_KEY=your_key_here
```

Restart. With a key present, the `DEMO` badge disappears and unknown codes go to
Keepa (amazon.ca first, then amazon.com as a fallback for US-only ASINs). Without a
key, everything is served from a fictional catalogue and clearly labelled.

---

## What works right now

| | |
|---|---|
| **Scan → resolve** | POST `/api/scans` runs the resolver cascade and returns a trace with per-step latency. |
| **Identifier handling** | GTIN-8/12/13/14 with mod-10 check digit, ASIN, ISBN, FNSKU (`X00…`), LPN. UPC-A and EAN-13 collapse to one GTIN-14 cache key. |
| **Confirm card** | Editable MSRP, category, condition, quantity. Band recalculates live from MSRP. |
| **Save** | POST `/api/items` creates the inventory row with an internal SKU (`MCS-000049`). |
| **Inventory** | Search by title/brand/ASIN/SKU, filter by price band, live totals. |
| **Analytics** | Retail value in stock, estimated sellable value at an adjustable recovery rate, value by price band and category, ageing buckets, 14-day intake sparkline, most valuable units. Aggregated server-side. |
| **Cascade visibility** | The trace panel shows which tier answered and how long it took — this is what makes a mis-scan debuggable instead of mysterious. |
| **Persistence** | Atomic JSON store, serialised writes, survives restarts. |

Keyboard: **Space** to scan, **Enter** to save.

## About the numbers on the Analytics screen

Two different quantities, and mixing them up is how people lie to themselves about
their business:

- **Retail value** is `MSRP × quantity`. It is what the stock would cost new. It is
  not money you have.
- **Est. sellable** applies a recovery rate you choose (default 40%) on top. It is a
  lever, labelled as an assumption, not a forecast.

The band and category totals are computed from `msrpCents`, never from the stored
`band` column, so the chart can never disagree with the items list. There is a test
you can run by eye: the band values must add up to the headline total.

## Design

Two colours — Canadian red `#C8102E` and white — over neutral greys. Price bands differ
by *weight*, not hue: a six-step grey ramp, so the only saturated thing on screen is the
primary action. If you add a component, keep it to that palette.

---

## Layout

```
src/
  domain/              pure logic, zero I/O, safe in the browser
    identifiers.ts     classify(), GTIN check digit, canonical keys
    pricing.ts         price bands, money formatting
    types.ts
  server/              Node-only
    orchestrator.ts    the resolver cascade
    providers.ts       Keepa adapter (CA → US domain fallback)
    catalog.ts         demo catalogue (only used without a key)
    store.ts           JSON store, atomic writes, serialised mutations
  components/          client UI
    ScanStage.tsx      viewport, cascade trace, confirm sheet
    InventoryBrowser.tsx
    TopBar.tsx · TabBar.tsx
  app/
    api/scans          POST — resolve a code
    api/items          GET list + stats, POST create
    api/items/[id]     PATCH edit (band always recomputed server-side)
```

The dependency rule holds: `domain` knows nothing about Postgres, HTTP or React.
Swapping the JSON store for Postgres means rewriting `store.ts` and nothing else.

---

## Deliberate limitations (M1 and beyond)

- **No camera yet.** The "Scan unit" button picks a demo code, and the barcode icon
  opens a text field. The real client needs `BarcodeDetector` in a Web Worker with a
  `zxing-wasm` fallback for Safari — the decode must stay on-device.
- **No FNSKU → ASIN vendor.** The resolver is stubbed and honestly reports `skipped`.
  There is no free public API for this; see `SYSTEM-DESIGN.md` §6.3.
- **No OCR / vision.** Tier 4–5 of the cascade are trace placeholders.
- **No batching or token bucket.** One scan = one Keepa call. The batcher matters at
  volume (see §6.2) and is the first thing to add once real volume starts.
- **Single user, no auth.** Everything is scoped to one implicit org.
- **JSON store, not Postgres.** Fine to a few thousand items on one machine. Not fine
  for concurrent writers across processes — the in-process mutex assumes a single
  Next server instance.
- **No shipment/box tables yet.** The header is hardcoded to `2026-W49 · Box 14`.

## Next, in order

1. Camera decode + offline outbox (IndexedDB) — without these it isn't usable on a
   warehouse floor.
2. Keepa batching + Redis token bucket.
3. Shipments and boxes, so the `38 scanned` counter means something.
4. Postgres migration + the manifest importer (resolver #0, and the cheapest possible
   fix for LPN).

## Going live

See **`DEPLOY.md`**. Short version: this needs a host with a persistent disk (Render,
Railway, or any VPS via `docker compose`) plus a Keepa API key — **not** Vercel, whose
filesystem would wipe your inventory on every deploy. `render.yaml` and `Dockerfile` are
included so it's a blueprint deploy, not a hand-build.

Check `GET /api/health` after deploying: `mode: "live"` means scans are hitting real
Amazon data.
