import * as polygon from './providers/polygon.js';
import * as finnhub from './providers/finnhub.js';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

const cache = new Map(); // ticker -> { float, expiresAt }

export async function getFloat(ticker) {
  const cached = cache.get(ticker);
  if (cached && cached.expiresAt > Date.now()) return cached.float;

  try {
    let float = null;
    if (config.quoteProvider === 'finnhub') {
      const r = await finnhub.getBasicFinancials(ticker);
      float = r?.float ?? null;
    } else {
      const r = await polygon.getTickerDetails(ticker);
      float = r?.float ?? null;
    }
    cache.set(ticker, { float, expiresAt: Date.now() + config.floatCacheTtlMs });
    return float;
  } catch (err) {
    logger.warn(`Float: failed to fetch for ${ticker}: ${err.message}`);
    return null;
  }
}
