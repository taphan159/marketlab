import type { Metadata } from 'next';
import { DcfLabClient } from '@/components/labs/DcfLabClient';
import { getAssetList, getTickerHistory } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Finance Valuation Lab — Interactive DCF',
};

export default async function DcfLabPage({
  searchParams,
}: {
  searchParams: Promise<{ symbol?: string }>;
}) {
  const { symbol } = await searchParams;
  const requested = (symbol ?? 'NVDA').trim().toUpperCase();

  const { assets } = await getAssetList();
  const equities = assets.filter((a) => a.dcfEligible);
  const requestedEquity = equities.find((a) => a.symbol === requested);

  let targetSymbol = requestedEquity ? requestedEquity.symbol : 'NVDA';
  let fallbackNotice: string | null = null;
  if (symbol && !requestedEquity) {
    fallbackNotice = `${requested} is not an individual corporate equity, so corporate DCF valuation defaults to NVDA. Select any of the 8 equities above.`;
    targetSymbol = 'NVDA';
  }

  const initialDetail = (await getTickerHistory(targetSymbol))!;

  return (
    <DcfLabClient
      initialDetail={initialDetail}
      equities={equities}
      fallbackNotice={fallbackNotice}
    />
  );
}
