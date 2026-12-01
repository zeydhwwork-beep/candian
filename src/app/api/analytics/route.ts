import { NextResponse } from 'next/server';

import { buildAnalytics } from '@/server/analytics';
import { readDb } from '@/server/store';

export const dynamic = 'force-dynamic';

/**
 * GET /api/analytics
 *
 * Aggregated server-side so the dashboard never depends on the browser holding
 * the whole inventory.
 */
export async function GET() {
  const db = await readDb();
  return NextResponse.json(buildAnalytics(db));
}
