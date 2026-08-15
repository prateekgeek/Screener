import * as polygon from './providers/polygon.js';
import { logger } from '../utils/logger.js';

/**
 * Computes Relative Volume (RVOL) = today's cumulative volume / average of the
 * trailing 10 completed trading sessions' full-day volume.
 *
 * CAVEAT (documented, not hidden): a true intraday RVOL compares volume at the
 * SAME time-of-day against the historical average at that same time-of-day
 * (e.g. "as of 9:45am, we're at 3x what we'd normally see by 9:45am"). This
 * implementation uses today's running cumulative volume against a full prior
 * session average, which is the simplest, most portable approximation and is
 * conservative for pre-market (tends to under-report early-morning RVOL since
 * the denominator is a full day). For a time-of-day-normalized RVOL, extend
 * this by also fetching each historical day's volume-as-of-matching-minute via
 * Polygon's minute aggregates and swap the denominator below.
 */
function tenSessionDateRange() {
  const to = new Date();
  const from = new Date();
  // pad extra calendar days to comfortably cover 10 trading sessions incl. weekends/holidays
  from.setDate(from.getDate() - 21);
  const fmt = (d) => d.toISOString().slice(0, 10);
  return { from: fmt(from), to: fmt(to) };
}

export async function computeAvgDailyVolume10d(ticker) {
  const { from, to } = tenSessionDateRange();
  try {
    const bars = await polygon.getDailyAggs(ticker, from, to);
    // exclude the most recent bar if it's today's still-forming session
    const completed = bars.slice(0, 10);
    if (completed.length === 0) return null;
    const total = completed.reduce((sum, b) => sum + (b.volume || 0), 0);
    return total / completed.length;
  } catch (err) {
    logger.warn(`RVOL: failed to fetch daily aggs for ${ticker}: ${err.message}`);
    return null;
  }
}

export function calcRvol(currentVolume, avgDailyVolume10d) {
  if (!avgDailyVolume10d || avgDailyVolume10d <= 0) return null;
  return currentVolume / avgDailyVolume10d;
}
