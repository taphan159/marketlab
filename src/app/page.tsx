import { getMarketOverview } from '@/lib/db';
import { MarketOverviewClient } from '@/components/market/MarketOverviewClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const data = await getMarketOverview();
  return <MarketOverviewClient data={data} />;
}
