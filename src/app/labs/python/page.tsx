import type { Metadata } from 'next';
import { PythonLabClient } from '@/components/labs/PythonLabClient';
import { getAssetList, getMultiTickerPrices, getTickerHistory } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Data Science Sandbox — In-Browser Python & pandas',
};

export default async function PythonLabPage({
  searchParams,
}: {
  searchParams: Promise<{ symbol?: string }>;
}) {
  const { symbol } = await searchParams;
  const requested = (symbol ?? 'NVDA').trim().toUpperCase();

  const [{ assets }, detailMaybe, multiTickerPrices] = await Promise.all([
    getAssetList(),
    getTickerHistory(requested),
    getMultiTickerPrices(),
  ]);

  const initialDetail = detailMaybe ?? (await getTickerHistory('NVDA'))!;

  return (
    <PythonLabClient
      initialDetail={initialDetail}
      assets={assets}
      multiTickerPrices={multiTickerPrices}
    />
  );
}
