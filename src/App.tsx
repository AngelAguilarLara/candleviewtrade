import { useCallback } from 'react';
import { ChartView } from './chart/ChartView';
import { PriceHeader } from './features/header/PriceHeader';
import { TimeframeChips } from './features/timeframes/TimeframeChips';
import { useAppStore } from './state/appStore';
import type { Timeframe } from './core/types';

export default function App() {
  const symbol = useAppStore((s) => s.symbol);
  const timeframe = useAppStore((s) => s.timeframe);
  const setTimeframeRaw = useAppStore((s) => s.setTimeframe);
  const setTimeframe = useCallback((tf: Timeframe) => setTimeframeRaw(tf), [setTimeframeRaw]);

  return (
    <div className="flex h-dvh flex-col bg-bg pb-[env(safe-area-inset-bottom)]">
      <PriceHeader timeframe={timeframe} />
      <TimeframeChips value={timeframe} onChange={setTimeframe} />
      <ChartView symbol={symbol} timeframe={timeframe} />
    </div>
  );
}
