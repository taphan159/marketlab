import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { TickerHubClient } from '@/components/ticker/TickerHubClient';
import { findUniverseAsset, MACRO_SERIES_IDS } from '@/lib/constants/universe';
import { getTickerHistory } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ symbol: string }>;
}): Promise<Metadata> {
  const { symbol } = await params;
  const upper = decodeURIComponent(symbol).trim().toUpperCase();
  const asset = findUniverseAsset(upper);
  if (!asset || asset.assetClass === 'macro') {
    return {
      title: 'Ticker Not Found',
    };
  }
  return {
    title: `${asset.symbol} Chart & Risk Hub`,
  };
}

export default async function TickerDetailPage({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  const { symbol } = await params;
  const upper = decodeURIComponent(symbol).trim().toUpperCase();

  if (MACRO_SERIES_IDS.includes(upper)) {
    redirect('/labs/macro');
  }

  const data = await getTickerHistory(upper);
  if (!data) {
    notFound();
  }

  return <TickerHubClient data={data} />;
}
