'use client';

import { useMemo, useState } from 'react';
import {
  formatPrice,
  formatChangePct,
  formatRvol,
  formatFloat,
  formatVolume,
  formatRelativeTime,
  changeColorClass,
  isExtremeFloat,
} from '../lib/format';

const COLUMNS = [
  { key: 'ticker', label: 'Ticker' },
  { key: 'price', label: 'Price' },
  { key: 'changePct', label: '% Change' },
  { key: 'rvol', label: 'RVOL' },
  { key: 'floatShares', label: 'Float (M)' },
  { key: 'volume', label: 'Volume' },
  { key: 'headline', label: 'Latest Headline' },
  { key: 'catalystTimestamp', label: 'Catalyst' },
];

export default function ScreenerTable({ rows, newTickers }) {
  const [sortKey, setSortKey] = useState('changePct');
  const [sortDir, setSortDir] = useState('desc');

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === 'string') {
        return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      return sortDir === 'asc' ? av - bv : bv - av;
    });
    return copy;
  }, [rows, sortKey, sortDir]);

  function toggleSort(key) {
    if (key === sortKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  }

  if (rows.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-lg border border-panel-700 bg-panel-900 text-ink-400">
        <p className="text-sm">No tickers currently meet all screener criteria.</p>
        <p className="text-xs text-ink-600">
          Float ≤ 20M · Price $1–$20 · RVOL ≥ 3x · Change ≥ +8% · Volume &gt; 100K
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-panel-700 bg-panel-900">
      <table className="w-full min-w-[900px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-panel-700 text-left text-xs uppercase tracking-wide text-ink-400">
            {COLUMNS.map((col) => (
              <th
                key={col.key}
                onClick={() => toggleSort(col.key)}
                className="cursor-pointer select-none whitespace-nowrap px-4 py-3 hover:text-ink-100"
              >
                {col.label}
                {sortKey === col.key && (
                  <span className="ml-1 text-amber-400">{sortDir === 'asc' ? '▲' : '▼'}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => {
            const flash = newTickers.has(row.ticker);
            const extremeFloat = isExtremeFloat(row.floatShares);
            return (
              <tr
                key={row.ticker}
                className={`border-b border-panel-800 last:border-0 hover:bg-panel-800/60 ${
                  flash ? 'animate-flash-row' : ''
                }`}
              >
                <td className="px-4 py-3 font-mono font-semibold text-ink-100">{row.ticker}</td>
                <td className="px-4 py-3 font-mono tabular text-ink-100">{formatPrice(row.price)}</td>
                <td className={`px-4 py-3 font-mono tabular ${changeColorClass(row.changePct)}`}>
                  {formatChangePct(row.changePct)}
                </td>
                <td className="px-4 py-3 font-mono tabular text-ink-100">{formatRvol(row.rvol)}</td>
                <td className="px-4 py-3 font-mono tabular">
                  <span className="text-ink-100">{formatFloat(row.floatShares)}</span>
                  {extremeFloat && (
                    <span className="ml-2 rounded border border-loss/40 bg-loss/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-loss">
                      Extreme
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 font-mono tabular text-ink-100">{formatVolume(row.volume)}</td>
                <td className="max-w-xs px-4 py-3 text-ink-100">
                  {row.headline ? (
                    <a
                      href={row.headlineUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="line-clamp-2 hover:text-amber-400 hover:underline"
                      title={row.headline}
                    >
                      {row.headline}
                    </a>
                  ) : (
                    <span className="text-ink-600">No recent catalyst</span>
                  )}
                  {row.headlineSource && (
                    <span className="ml-1 text-xs text-ink-600">— {row.headlineSource}</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-ink-400">
                  {formatRelativeTime(row.catalystTimestamp)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
