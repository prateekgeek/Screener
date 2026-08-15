'use client';

import { formatRelativeTime } from '../lib/format';

const STATUS_LABEL = {
  connecting: 'Connecting…',
  open: 'Live',
  closed: 'Reconnecting…',
};

export default function StatusBar({ status, updatedAt, matchCount }) {
  const dotClass =
    status === 'open'
      ? 'bg-gain shadow-glow animate-pulse-dot'
      : status === 'connecting'
      ? 'bg-amber-400 animate-pulse-dot'
      : 'bg-loss';

  return (
    <div className="flex flex-wrap items-center gap-4 text-sm text-ink-400">
      <div className="flex items-center gap-2">
        <span className={`h-2.5 w-2.5 rounded-full ${dotClass}`} />
        <span className="font-medium text-ink-100">{STATUS_LABEL[status] ?? status}</span>
      </div>
      <div className="tabular">
        Matches: <span className="font-semibold text-ink-100">{matchCount}</span>
      </div>
      <div className="tabular">Last scan: {formatRelativeTime(updatedAt)}</div>
    </div>
  );
}
