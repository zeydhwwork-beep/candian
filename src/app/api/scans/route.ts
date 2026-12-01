import { NextResponse } from 'next/server';

import { DEMO_SCAN_CODES } from '@/server/catalog';
import { resolveScan } from '@/server/orchestrator';

export const dynamic = 'force-dynamic';

/**
 * POST /api/scans
 * Body: { code?: string }
 *
 * With no body the endpoint picks a demo code, which is what the "Scan unit"
 * button uses before the camera pipeline lands in M1.
 */
export async function POST(req: Request) {
  let body: { code?: unknown } = {};
  try {
    body = (await req.json()) as { code?: unknown };
  } catch {
    // empty body is fine
  }

  const supplied = typeof body.code === 'string' ? body.code.trim() : '';
  const code =
    supplied ||
    DEMO_SCAN_CODES[Math.floor(Math.random() * DEMO_SCAN_CODES.length)];

  const result = await resolveScan(code);
  return NextResponse.json(result);
}
