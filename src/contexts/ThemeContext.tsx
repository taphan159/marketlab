'use client';

import * as React from 'react';
import { ThemeProvider as NextThemesProvider, useTheme } from 'next-themes';
import type { ThemeMode } from '@/lib/db/types';

const emptySubscribe = () => () => {};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      disableTransitionOnChange
      storageKey="marketlab-theme"
    >
      {children}
    </NextThemesProvider>
  );
}

export function useThemeMode(): {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  mounted: boolean;
} {
  const { resolvedTheme, setTheme: nextSetTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const theme: ThemeMode =
    mounted && resolvedTheme === 'dark' ? 'dark' : 'light';

  const setTheme = React.useCallback(
    (next: ThemeMode) => {
      nextSetTheme(next);
    },
    [nextSetTheme]
  );

  const toggleTheme = React.useCallback(() => {
    nextSetTheme(theme === 'dark' ? 'light' : 'dark');
  }, [nextSetTheme, theme]);

  return {
    theme,
    setTheme,
    toggleTheme,
    mounted,
  };
}
