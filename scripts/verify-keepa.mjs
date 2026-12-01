#!/usr/bin/env node
/**
 * Live check against Keepa. Run it after pasting a key:
 *
 *   npm run verify:keepa
 *   npm run verify:keepa -- 012345678905     # any UPC / ASIN / ISBN
 *
 * Costs 1 token. Prints the key masked, the token balance, and one real
 * product mapped the same way the app maps it — so a pass here means the
 * scan pipeline will work, not just that the key is the right shape.
 */

const KEY = process.env.KEEPA_API_KEY;

const CA = 6;
const US = 1;

const mask = (k) => (k.length > 10 ? `${k.slice(0, 4)}…${k.slice(-4)}` : '***');

const ms = (t0) => `${Date.now() - t0} ms`;

function fail(msg) {
  console.error(`\n  ✗ ${msg}\n`);
  process.exit(1);
}

if (!KEY) {
  fail(
    'KEEPA_API_KEY is not set. Copy .env.example to .env.local and paste your key.',
  );
}

const code = (process.argv[2] || 'B08N5WRWNW').trim();

async function token() {
  const res = await fetch(
    `https://api.keepa.com/token?key=${encodeURIComponent(KEY)}`,
    { signal: AbortSignal.timeout(15000) },
  );

  if (res.status === 401 || res.status === 403) {
    fail('Keepa rejected this key (401/403). Is the API plan active?');
  }
  if (!res.ok) fail(`Keepa /token returned ${res.status}.`);

  return res.json();
}

async function product(c, domain) {
  const url = new URL('https://api.keepa.com/product');
  url.searchParams.set('key', KEY);
  url.searchParams.set('domain', String(domain));
  url.searchParams.set('code', c);
  url.searchParams.set('stats', '1');
  url.searchParams.set('history', '0');
  url.searchParams.set('offers', '0');

  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (res.status === 429) fail('Out of tokens (429). Top up or wait for refill.');
  if (!res.ok) fail(`Keepa /product returned ${res.status}.`);

  const data = await res.json();
  return data.products?.[0] ?? null;
}

(async () => {
  console.log(`\n  Keepa live check`);
  console.log(`  key   ${mask(KEY)}`);
  console.log(`  code  ${code}\n`);

  try {
    const t = await token();
    console.log(`  tokens left     ${t.tokensLeft ?? '?'}`);
    console.log(`  refill rate     ${t.refillRate ?? '?'} / min`);
    console.log(`  tokens consumed ${t.tokensConsumed ?? '?'}\n`);

    let t0 = performance.now();
    let p = await product(code, CA);
    let marketplace = 'amazon.ca';

    if (!p) {
      console.log(`  no listing on amazon.ca — retrying amazon.com`);
      t0 = performance.now();
      p = await product(code, US);
      marketplace = 'amazon.com';
    }

    if (!p) {
      console.log(`  ○ key works, but no product for ${code} on .ca or .com`);
      console.log(`    (that is a data miss, not a configuration problem)\n`);
      process.exit(0);
    }

    const elapsed = ms(t0);
    const asin = p.asin ?? '?';
    const image = p.imagesCSV?.split(',')[0];
    const listPrice = typeof p.listPrice === 'number' && p.listPrice > 0
      ? `CA$${(p.listPrice / 100).toFixed(2)}`
      : '—';

    console.log(`  ✓ matched on ${marketplace} in ${elapsed}`);
    console.log(`\n  ASIN        ${asin}`);
    console.log(`  title       ${p.title ?? '—'}`);
    console.log(`  brand       ${p.brand ?? p.manufacturer ?? '—'}`);
    console.log(`  MSRP        ${listPrice}`);
    console.log(
      `  image       ${image ? `https://m.media-amazon.com/images/I/${image}` : '—'}`,
    );
    console.log(`\n  The scan pipeline will resolve this product.\n`);
  } catch (err) {
    const msg = err?.message ?? String(err);
    if (msg === 'fetch failed' || msg.includes('getaddrinfo')) {
      fail(
        'Could not reach api.keepa.com from this machine. Check the internet connection, VPN or firewall.',
      );
    }
    fail(msg);
  }
})();
