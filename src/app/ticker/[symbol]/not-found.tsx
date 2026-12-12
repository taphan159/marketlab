import Link from 'next/link';
import { ArrowLeft, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function TickerNotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-20 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <SearchX className="size-6" aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">
        Ticker Not Found
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        That symbol is not part of the curated MarketLab 15-series educational
        universe. Return to the overview or press Cmd+K to search available tickers.
      </p>
      <Button asChild className="mt-6 gap-2">
        <Link href="/">
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Back to Market Overview</span>
        </Link>
      </Button>
    </div>
  );
}
