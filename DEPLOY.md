# Deploying this for real

Two things stand between this repo and a live URL: **a host with a persistent disk**
and **a Keepa API key**. Both require accounts in your name, so this document gives you
the exact steps rather than a deployment I can't perform from here.

---

## Read this first: not Vercel

Vercel's filesystem is ephemeral. Inventory is stored in `.data/db.json`, so on Vercel
every deploy, restart or cold start would **silently wipe your stock**. That is not a
bug you want to discover after a week of scanning.

Two ways forward:

| | |
|---|---|
| **Now (fastest)** | Deploy to a host with a disk — Render, Railway, Fly, or any VPS. Works today, no code changes. |
| **Later (scales)** | Swap `src/server/store.ts` for Postgres (Neon/Supabase free tier), then Vercel becomes viable. The store is the only file that has to change. |

Do the first one to get live. Do the second before a second location or a second
simultaneous user matters — the JSON store assumes a single running instance.

---

## Step 1 — Get a Keepa key

1. <https://keepa.com/#!api> → subscribe (API access is a separate paid plan from the
   data subscription).
2. Copy the key. It looks like a 52-character string.
3. Note your plan's **token refill rate** — one product lookup costs one token.

Without a key the app runs on a fictional catalogue and every result is badged `DEMO`.
That is deliberate: demo data must never be mistaken for a real Amazon match.

---

## Step 2 — Deploy

### Option A · Render (recommended, ~10 minutes)

1. Push this folder to a GitHub repo.
2. <https://dashboard.render.com> → **New → Blueprint** → pick the repo.
3. Render reads `render.yaml` and asks for `KEEPA_API_KEY`. Paste it.
4. Apply. First build takes ~4 minutes.
5. Open `https://<your-service>.onrender.com/api/health`.

The blueprint attaches a 1 GB disk at `/app/.data`. **Do not remove it** — that disk
is your inventory.

> Render disks need a paid instance type (Starter, ~$7/mo). The free tier has no disk,
> which means no persistence.

### Option B · Railway

1. New project → Deploy from repo → it detects the `Dockerfile`.
2. Settings → **Volumes** → mount at `/app/.data`.
3. Variables → `KEEPA_API_KEY`.

### Option C · Your own VPS

```bash
git clone <your-repo> && cd my-canadian-stock
cp .env.example .env.local        # paste your key
docker compose up -d --build
```

Put Caddy or nginx in front for TLS. `docker compose` already mounts a named volume.

---

## Step 3 — Prove it's live

```bash
curl https://<your-host>/api/health
```

```json
{ "mode": "live", "keepa": { "configured": true, "ok": true,
  "tokensLeft": 1180, "refillRate": 60 } }
```

`mode: "live"` and `ok: true` means scans hit real Amazon data. The same status appears
at the bottom of the Analytics screen.

Then scan something you physically have: a UPC should return a real title, image and
MSRP. If it returns nothing, the UPC probably has no amazon.ca listing — the resolver
already retries amazon.com before giving up.

---

## What is still not built

Be clear-eyed about this before you put it in front of staff:

- **No camera.** The scan button picks a demo code; the barcode icon opens a text field.
  Until `BarcodeDetector` lands, this is an intake tool, not a scanning tool.
- **No offline mode.** Warehouse wifi will drop. Every failed save is a lost unit.
- **No FNSKU vendor.** The resolver reports `skipped` rather than pretending.
- **No manifest import.** This is the cheapest fix for LPN codes and the highest-value
  next feature.

The honest order: camera → offline queue → manifest import → Postgres.
