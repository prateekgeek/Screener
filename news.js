import * as polygon from './providers/polygon.js';
import * as finnhub from './providers/finnhub.js';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

const cache = new Map(); // ticker -> { data, expiresAt }

function todayRange() {
  const to = new Date().toISOString().slice(0, 10);
  const fromD = new Date();
  fromD.setDate(fromD.getDate() - 1);
  const from = fromD.toISOString().slice(0, 10);
  return { from, to };
}

function isWithinLast24h(publishedAt) {
  const t = new Date(publishedAt).getTime();
  if (Number.isNaN(t)) return false;
  return Date.now() - t <= 24 * 60 * 60 * 1000;
}

export async function getLatestHeadline(ticker) {
  const cached = cache.get(ticker);
  if (cached && cached.expiresAt > Date.now()) return cached.data;

  try {
    let articles = [];
    if (config.newsProvider === 'finnhub') {
      const { from, to } = todayRange();
      articles = await finnhub.getTickerNews(ticker, from, to);
    } else {
      articles = await polygon.getTickerNews(ticker, 5);
    }

    const recent = articles.filter((a) => isWithinLast24h(a.publishedAt));
    const top = recent[0] || null; // most recent article within last 24h, or null (no catalyst)

    cache.set(ticker, { data: top, expiresAt: Date.now() + config.newsCacheTtlMs });
    return top;
  } catch (err) {
    logger.warn(`News: failed to fetch for ${ticker}: ${err.message}`);
    return null;
  }
}
