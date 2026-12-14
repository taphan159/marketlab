'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Search, TrendingUp, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CommandSearch } from './CommandSearch';
import { LearningModeToggle } from './LearningModeToggle';
import { ThemeToggle } from './ThemeToggle';

const NAV_ITEMS = [
  { href: '/', label: 'Overview' },
  { href: '/labs/risk', label: 'Risk & CAPM' },
  { href: '/labs/dcf', label: 'DCF' },
  { href: '/labs/macro', label: 'Macro' },
  { href: '/labs/python', label: 'Python' },
] as const;

export function Header() {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [mobileMenuPath, setMobileMenuPath] = React.useState<string | null>(
    null
  );
  const mobileMenuOpen = mobileMenuPath === pathname;

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3 py-1.5 sm:h-14 sm:flex-nowrap sm:px-6 sm:py-0">
          {/* Left: Brand & Desktop Nav */}
          <div className="flex min-w-0 items-center gap-4 lg:gap-6">
            <Link
              href="/"
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-md py-1 font-semibold tracking-tight text-foreground sm:min-h-9"
            >
              <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <TrendingUp className="size-4" aria-hidden="true" />
              </span>
              <span className="text-base font-bold tracking-tight">
                MarketLab
              </span>
            </Link>

            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-1 md:flex"
            >
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                      active
                        ? 'bg-accent text-accent-foreground font-semibold'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Single DOM instance of LearningModeToggle: sub-row on <sm, inline right on >=sm */}
          <div className="order-last flex w-full items-center justify-between border-t border-border/60 pt-1 sm:order-none sm:ml-auto sm:w-auto sm:border-0 sm:pt-0">
            <span className="text-xs font-medium text-muted-foreground sm:hidden">
              Mode
            </span>
            <LearningModeToggle />
          </div>

          {/* Right: Search, Theme, Mobile Menu */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSearchOpen(true)}
              data-testid="header-search-trigger"
              aria-label="Search tickers and labs"
              className="h-11 min-w-11 gap-2 px-2.5 text-muted-foreground sm:h-9 sm:min-w-0 sm:px-3"
            >
              <Search className="size-4 shrink-0" aria-hidden="true" />
              <span className="hidden text-xs lg:inline">Search tickers...</span>
              <kbd className="hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline-block">
                ⌘K
              </kbd>
            </Button>

            <ThemeToggle />

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() =>
                setMobileMenuPath((prev) =>
                  prev === pathname ? null : pathname
                )
              }
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="size-11 md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="size-4" aria-hidden="true" />
              ) : (
                <Menu className="size-4" aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen ? (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-border bg-card px-3 py-3 md:hidden"
          >
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item, idx) => {
                const active =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'flex min-h-11 items-center rounded-md border border-border px-3 py-2 text-sm font-medium transition-colors',
                      idx === 0 && 'col-span-2',
                      active
                        ? 'border-primary/40 bg-accent text-accent-foreground font-semibold'
                        : 'bg-background text-foreground hover:bg-muted'
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        ) : null}
      </header>

      <CommandSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}
