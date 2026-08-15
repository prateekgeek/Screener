import pLimit from 'p-limit';
import * as polygon from './providers/polygon.js';
import { computeAvgDailyVolume10d, calcRvol } from './rvol.js';
import { getFloat } from './float.js';
import { getLatestHeadline } from './news.js';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

const limit = pLimit(config.maxConcurrentRequests);

// ticker -> last known snapshot, so the frontend/consumer can diff "new" hits
let lastMatchedTickers = new Set();

/**
 * Cheap, synchronous pre-filter on the raw snapshot BEFORE we spend any
 * per-ticker API budget on float/RVOL/news. This is what keeps the scanner
 * affordable: out of ~10k+ US tickers, this narrows candidates to a handful
 * before the expensive calls happen.
 */
function passesCheapFilters(snap) {
  const { minPrice, maxPrice, minChangePct, minVolume } = config.screener;
  if (snap.price == null || snap.changePct == null) return false;
  if (snap.price < minPrice || snap.price > maxPrice) return false;
  if (snap.changePct < minChangePct) return false;
  if ((snap.dayVolume ?? 0) < minVolume) return false;
  return true;
}

function passesFloatFilter(float) {
  const { maxFloat, floatHardCeiling } = config.screener;
  if (float == null) return false; // unknown float -> exclude (can't verify Ross Cameron's core rule)
  return float <= maxFloat && float <= floatHardCeiling;
}

function passesRvolFilter(rvol) {
  if (rvol == null) return false;
  return rvol >= config.screener.minRvol;
}

/**
 * Runs one full scan cycle:
 *  1. Pull full market snapshot (1 API call)
 *  2. Cheap-filter on price/change%/volume (no API cost)
 *  3. For surviving candidates, fetch float (cached ~24h) and RVOL baseline in parallel,
 *     bounded by MAX_CONCURRENT_REQUESTS
 *  4. Keep only candidates passing float + RVOL
 *  5. Fetch latest 24h headline for the final match set
 *  6. Return sorted-by-%change-desc result set + which tickers are newly added
 */
export async function runScanCycle() {
  const snapshot = await polygon.getFullMarketSnapshot();
  const candidates = snapshot.filter(passesCheapFilters);
  logger.debug(`Cheap filter: ${candidates.length}/${snapshot.length} candidates survived`);

  const enriched = await Promise.all(
    candidates.map((c) =>
      limit(async () => {
        const [float, avgVol10d] = await Promise.all([
          getFloat(c.ticker),
          computeAvgDailyVolume10d(c.ticker),
        ]);
        const rvol = calcRvol(c.dayVolume, avgVol10d);
        return { ...c, float, rvol };
      })
    )
  );

  const finalMatches = enriched.filter(
    (c) => passesFloatFilter(c.float) && passesRvolFilter(c.rvol)
  );

  const withNews = await Promise.all(
    finalMatches.map((c) =>
      limit(async () => {
        const headline = await getLatestHeadline(c.ticker);
        return {
          ticker: c.ticker,
          price: round2(c.price),
          changePct: round2(c.changePct),
          rvol: round2(c.rvol),
          floatShares: c.float,
          volume: c.dayVolume,
          headline: headline?.headline ?? null,
          headlineUrl: headline?.url ?? null,
          headlineSource: headline?.source ?? null,
          catalystTimestamp: headline?.publishedAt ?? null,
          scannedAt: new Date().toISOString(),
        };
      })
    )
  );

  withNews.sort((a, b) => b.changePct - a.changePct);

  const currentTickerSet = new Set(withNews.map((r) => r.ticker));
  const newTickers = [...currentTickerSet].filter((t) => !lastMatchedTickers.has(t));
  lastMatchedTickers = currentTickerSet;

  return { results: withNews, newTickers };
}

function round2(n) {
  return typeof n === 'number' ? Math.round(n * 100) / 100 : n;
}
