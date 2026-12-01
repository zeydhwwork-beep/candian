import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * GET /api/health
 *
 * Answers the only question that matters before a live run: will a scan hit
 * real Amazon data, or the demo catalogue? Uses Keepa's /token endpoint, which
 * reports balance without spending a token.
 */
export async function GET() {
  const key = process.env.KEEPA_API_KEY;

  if (!key) {
    return NextResponse.json({
      mode: 'demo',
      keepa: { configured: false },
      note: 'No KEEPA_API_KEY set — every result is fictional and flagged DEMO.',
    });
  }

  try {
    const res = await fetch(
      `https://api.keepa.com/token?key=${encodeURIComponent(key)}`,
      { signal: AbortSignal.timeout(6000), cache: 'no-store' },
    );

    if (!res.ok) {
      return NextResponse.json({
        mode: 'live',
        keepa: {
          configured: true,
          ok: false,
          status: res.status,
          note:
            res.status === 401 || res.status === 403
              ? 'Key rejected by Keepa.'
              : 'Keepa did not answer as expected.',
        },
      });
    }

    const d = (await res.json()) as {
      tokensLeft?: number;
      refillRate?: number;
      tokensConsumed?: number;
    };

    return NextResponse.json({
      mode: 'live',
      keepa: {
        configured: true,
        ok: true,
        tokensLeft: d.tokensLeft ?? null,
        refillRate: d.refillRate ?? null,
        tokensConsumed: d.tokensConsumed ?? null,
      },
    });
  } catch {
    return NextResponse.json({
      mode: 'live',
      keepa: { configured: true, ok: false, note: 'Could not reach Keepa.' },
    });
  }
}
