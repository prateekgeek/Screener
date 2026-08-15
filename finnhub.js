import axios from 'axios';
import { config } from '../../config.js';
import { logger } from '../../utils/logger.js';

const BASE_URL = 'https://finnhub.io/api/v1';

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 10_000,
  params: { token: config.finnhubApiKey },
});

client.interceptors.response.use(
  (r) => r,
  (err) => {
    logger.error(`Finnhub request failed [${err?.response?.status}] ${err?.config?.url}: ${err.message}`);
    throw err;
  }
);

/**
 * Finnhub has no single "full market snapshot" endpoint on standard plans.
 * This adapter is provided as a fallback / secondary source primarily for
 * news and per-ticker quotes/float; for the primary scanning loop, Polygon's
 * snapshot endpoint is strongly recommended (see providers/polygon.js).
 * If you only have a Finnhub key, you must supply your own candidate ticker
 * universe (e.g. an exchange symbol list) and this function will quote each
 * one individually — expect to be rate-limited on large universes.
 */
export async function getQuote(ticker) {
  const { data } = await client.get('/quote', { params: { symbol: ticker } });
  if (!data || data.c === 0) return null;
  return {
    ticker,
    price: data.c,
    prevClose: data.pc,
    changePct: data.pc ? ((data.c - data.pc) / data.pc) * 100 : null,
    dayVolume: null, // Finnhub /quote does not return volume; use /stock/candle for that
  };
}

export async function getBasicFinancials(ticker) {
  const { data } = await client.get('/stock/metric', { params: { symbol: ticker, metric: 'all' } });
  const shareFloat = data?.metric?.shareOutstanding
    ? data.metric.shareOutstanding * 1_000_000
    : null;
  return { ticker, float: shareFloat };
}

export async function getTickerNews(ticker, fromDate, toDate) {
  const { data } = await client.get('/company-news', { params: { symbol: ticker, from: fromDate, to: toDate } });
  return (data || []).slice(0, 3).map((n) => ({
    headline: n.headline,
    source: n.source,
    url: n.url,
    publishedAt: new Date(n.datetime * 1000).toISOString(),
  }));
}
