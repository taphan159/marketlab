import { NextResponse } from 'next/server';
import { getTickerHistory } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  context: { params: Promise<{ symbol: string }> }
) {
  try {
    const { symbol } = await context.params;
    const data = await getTickerHistory(decodeURIComponent(symbol));
    if (!data) {
      return NextResponse.json(
        { error: `Ticker symbol '${symbol.toUpperCase()}' not found.` },
        { status: 404 }
      );
    }
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load ticker detail.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
