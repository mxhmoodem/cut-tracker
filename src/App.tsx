import { useEffect, useRef } from 'react';
import { useApp } from './state/store';
import { C, DEFAULTS, FONT } from './theme';
import { Today } from './screens/Today';
import { WeighIn } from './screens/WeighIn';
import { Progress } from './screens/Progress';
import { Log } from './screens/Log';
import { Setup } from './screens/Setup';
import { SwapSheet } from './components/SwapSheet';
import { FoodSheet } from './components/FoodSheet';
import { SyncBadge } from './components/SyncBadge';
import type { ScreenId } from './domain/types';

const TABS: Array<[ScreenId, string]> = [
  ['today', 'Today'],
  ['weigh', 'Weight'],
  ['progress', 'Progress'],
  ['log', 'Log'],
  ['setup', 'Setup'],
];

export function App({
  signalColor = DEFAULTS.signalColor,
  rawDotWeight = DEFAULTS.rawDotWeight,
}: {
  signalColor?: string;
  rawDotWeight?: number;
}) {
  const { ui, go } = useApp();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Each screen starts at the top rather than inheriting the last one's scroll.
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [ui.screen]);

  return (
    <div
      data-anim="app"
      style={{
        width: '100%', maxWidth: 430, margin: '0 auto', height: '100dvh', minHeight: 620,
        display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden',
        background: C.paper, color: C.ink, fontFamily: FONT.sans,
      }}
    >
      <div
        ref={scrollRef}
        data-scroll="1"
        style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}
      >
        {ui.screen === 'today' && <Today />}
        {ui.screen === 'weigh' && (
          <WeighIn signalColor={signalColor} rawDotWeight={rawDotWeight} />
        )}
        {ui.screen === 'progress' && <Progress />}
        {ui.screen === 'log' && <Log />}
        {ui.screen === 'setup' && <Setup />}
      </div>

      <nav
        style={{
          flex: '0 0 auto', display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 2,
          padding: '8px 8px 10px', background: C.card, borderTop: `1px solid ${C.border}`,
          boxShadow: '0 -8px 24px -20px rgba(26,25,23,.5)',
        }}
      >
        {TABS.map(([id, label]) => {
          const on = ui.screen === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => go(id)}
              aria-current={on ? 'page' : undefined}
              className="fr-in"
              style={{
                height: 46, background: on ? C.ink : 'transparent', border: 0, borderRadius: 14,
                display: 'grid', placeItems: 'center', cursor: 'pointer',
                color: on ? C.cream : C.muted3, fontSize: 12, fontWeight: on ? 600 : 500,
                transition: 'background .2s',
              }}
            >
              {label}
            </button>
          );
        })}
      </nav>

      <SyncBadge />
      <SwapSheet />
      <FoodSheet />
    </div>
  );
}
