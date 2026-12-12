import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { TickerHubClient } from '@/components/ticker/TickerHubClient';
import { MACRO_SERIES_IDS } from '@/lib/constants/universe';
import { getTickerHistory } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ symbol: string }>;
}): Promise<Metadata> {
  const { symbol } = await params;
  const upper = decodeURIComponent(symbol).toUpperCase();
  return {
    title: `${upper} Chart & Risk Hub`,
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
