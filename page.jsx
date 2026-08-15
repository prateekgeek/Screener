'use client';

import { useCallback, useRef, useState } from 'react';
import ScreenerTable from '../components/ScreenerTable';
import AlertToggle from '../components/AlertToggle';
import StatusBar from '../components/StatusBar';
import { useScreenerSocket } from '../hooks/useScreenerSocket';
import { playAlertBeep } from '../lib/audioAlert';

const FLASH_DURATION_MS = 4000;

export default function Page() {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [newTickers, setNewTickers] = useState(new Set());
  const [tape, setTape] = useState([]); // recent alert tickers for the scrolling ribbon
  const flashTimers = useRef({});

  const handleAlert = useCallback(
    (tickers) => {
      if (!tickers.length) return;

      if (soundEnabled) playAlertBeep();

      setNewTickers((prev) => {
        const next = new Set(prev);
        tickers.forEach((t) => next.add(t));
        return next;
      });

      setTape((prev) => [...tickers, ...prev].slice(0, 20));

      tickers.forEach((t) => {
        clearTimeout(flashTimers.current[t]);
        flashTimers.current[t] = setTimeout(() => {
          setNewTickers((prev) => {
            const next = new Set(prev);
            next.delete(t);
            return next;
          });
        }, FLASH_DURATION_MS);
      });
    },
    [soundEnabled]
  );

  const { results, status, updatedAt } = useScreenerSocket({ onAlert: handleAlert });

  return (
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-5 px-6 py-8">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ScanningRadar />
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-ink-100">
                Momentum Screener
              </h1>
              <p className="text-xs text-ink-400">
                Low-float breakout scanner — Warrior Trading style criteria
              </p>
            </div>
          </div>
          <AlertToggle enabled={soundEnabled} onChange={setSoundEnabled} />
        </div>

        <StatusBar status={status} updatedAt={updatedAt} matchCount={results.length} />

        {tape.length > 0 && <AlertTape tickers={tape} />}

        <CriteriaBar />
      </header>

      <ScreenerTable rows={results} newTickers={newTickers} />

      <footer className="pb-6 pt-2 text-center text-xs text-ink-600">
        Data for informational purposes only. Not investment advice. Float figures are
        shares-outstanding proxies — verify before trading.
      </footer>
    </main>
  );
}

function CriteriaBar() {
  const items = [
    'Float ≤ 20M',
    'Price $1–$20',
    'RVOL ≥ 3x',
    'Change ≥ +8%',
    'Vol > 100K',
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((label) => (
        <span
          key={label}
          className="rounded-full border border-panel-700 bg-panel-800 px-3 py-1 text-xs text-ink-400"
        >
          {label}
        </span>
      ))}
    </div>
  );
}

function AlertTape({ tickers }) {
  const loop = [...tickers, ...tickers];
  return (
    <div className="relative overflow-hidden rounded-md border border-amber-500/30 bg-amber-400/5 py-1.5">
      <div className="flex w-max animate-ticker gap-6 whitespace-nowrap px-4 text-xs font-mono text-amber-400">
        {loop.map((t, i) => (
          <span key={`${t}-${i}`}>● NEW MATCH — {t}</span>
        ))}
      </div>
    </div>
  );
}

/** Signature element: a small radar-sweep glyph indicating the scanner is actively polling */
function ScanningRadar() {
  return (
    <div className="relative flex h-9 w-9 items-center justify-center rounded-full border border-panel-700 bg-panel-900">
      <div className="h-2 w-2 rounded-full bg-amber-400 shadow-glow-amber animate-pulse-dot" />
      <svg
        className="absolute inset-0 h-full w-full animate-[spin_3s_linear_infinite]"
        viewBox="0 0 36 36"
        fill="none"
      >
        <circle cx="18" cy="18" r="16" stroke="#1F2430" strokeWidth="1" />
        <path d="M18 18 L18 3 A15 15 0 0 1 30 11 Z" fill="url(#sweep)" opacity="0.5" />
        <defs>
          <linearGradient id="sweep" x1="18" y1="3" x2="30" y2="11" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F5A524" stopOpacity="0.6" />
            <stop offset="1" stopColor="#F5A524" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
