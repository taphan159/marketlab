import { NextRequest, NextResponse } from 'next/server';
import { getMarketOverview } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const includePrices =
      request.nextUrl.searchParams.get('includePrices') === '1' ||
      request.nextUrl.searchParams.get('includePrices') === 'true';

    const data = await getMarketOverview({
      includeMultiTickerPrices: includePrices,
    });
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to load market overview.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
