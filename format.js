export function formatPrice(n) {
  if (n == null) return '—';
  return `$${n.toFixed(2)}`;
}

export function formatChangePct(n) {
  if (n == null) return '—';
  const sign = n > 0 ? '+' : '';
  return `${sign}${n.toFixed(1)}%`;
}

export function formatRvol(n) {
  if (n == null) return '—';
  return `${n.toFixed(1)}x`;
}

export function formatFloat(shares) {
  if (shares == null) return '—';
  return `${(shares / 1_000_000).toFixed(1)}M`;
}

export function formatVolume(n) {
  if (n == null) return '—';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return `${n}`;
}

export function formatRelativeTime(isoString) {
  if (!isoString) return '—';
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/** Tailwind class for % change cell per Ross Cameron severity bands */
export function changeColorClass(pct) {
  if (pct == null) return 'text-ink-400';
  if (pct > 30) return 'text-gain-bright font-semibold drop-shadow-glow';
  if (pct > 15) return 'text-gain font-semibold';
  return 'text-gain-soft';
}

/** True if float is small enough to warrant the extreme-volatility warning badge */
export function isExtremeFloat(shares) {
  return typeof shares === 'number' && shares < 2_000_000;
}
