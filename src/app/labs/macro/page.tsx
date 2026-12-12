import type { Metadata } from 'next';
import { MacroLabClient } from '@/components/labs/MacroLabClient';
import { getMacroData } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Economics & Macro Lab — Yield Curves & Bond Duration',
};

export default async function MacroLabPage() {
  const data = await getMacroData();
  return <MacroLabClient data={data} />;
}
