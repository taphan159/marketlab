'use client';

import * as React from 'react';
import type { LearningMode } from '@/lib/db/types';

const STORAGE_KEY = 'marketlab-learning-mode';
const listeners = new Set<() => void>();

function subscribeLearningMode(callback: () => void): () => void {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      callback();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

function getClientSnapshot(): LearningMode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'analyst' ? 'analyst' : 'explorer';
  } catch {
    return 'explorer';
  }
}

function getServerSnapshot(): LearningMode {
  return 'explorer';
}

const emptySubscribe = () => () => {};

interface LearningModeContextValue {
  mode: LearningMode;
  setMode: (mode: LearningMode) => void;
  toggleMode: () => void;
  isExplorer: boolean;
  isAnalyst: boolean;
  mounted: boolean;
}

const LearningModeContext = React.createContext<LearningModeContextValue>({
  mode: 'explorer',
  setMode: () => {},
  toggleMode: () => {},
  isExplorer: true,
  isAnalyst: false,
  mounted: false,
});

export function LearningModeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const mode = React.useSyncExternalStore(
    subscribeLearningMode,
    getClientSnapshot,
    getServerSnapshot
  );
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const setMode = React.useCallback((next: LearningMode) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
    for (const listener of listeners) {
      listener();
    }
  }, []);

  const toggleMode = React.useCallback(() => {
    setMode(mode === 'explorer' ? 'analyst' : 'explorer');
  }, [mode, setMode]);

  const value = React.useMemo<LearningModeContextValue>(
    () => ({
      mode,
      setMode,
      toggleMode,
      isExplorer: mode === 'explorer',
      isAnalyst: mode === 'analyst',
      mounted,
    }),
    [mode, setMode, toggleMode, mounted]
  );

  return (
    <LearningModeContext.Provider value={value}>
      {children}
    </LearningModeContext.Provider>
  );
}

export function useLearningMode(): LearningModeContextValue {
  return React.useContext(LearningModeContext);
}
