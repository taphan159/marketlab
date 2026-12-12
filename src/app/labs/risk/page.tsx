import type { Metadata } from 'next';
import { RiskLabClient } from '@/components/labs/RiskLabClient';
import { getAssetList, getTickerHistory } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Stats & Math Lab — VaR & CAPM Regression',
};

export default async function RiskLabPage({
  searchParams,
}: {
  searchParams: Promise<{ symbol?: string }>;
}) {
  const { symbol } = await searchParams;
  const requested = (symbol ?? 'NVDA').trim().toUpperCase();

  const [{ assets }, detailMaybe] = await Promise.all([
    getAssetList(),
    getTickerHistory(requested),
  ]);

  const initialDetail = detailMaybe ?? (await getTickerHistory('NVDA'))!;

  return <RiskLabClient initialDetail={initialDetail} assets={assets} />;
}
