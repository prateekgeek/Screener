import axios from 'axios';
import { config } from '../../config.js';
import { logger } from '../../utils/logger.js';

const BASE_URL = 'https://api.polygon.io';

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 10_000,
  params: { apiKey: config.polygonApiKey },
});

client.interceptors.response.use(
  (r) => r,
  (err) => {
    const status = err?.response?.status;
    const url = err?.config?.url;
    if (status === 429) {
      logger.warn(`Polygon rate limit hit on ${url}`);
    } else {
      logger.error(`Polygon request failed [${status}] ${url}: ${err.message}`);
    }
    throw err;
  }
);

/**
 * Full-market snapshot: one call returns day OHLC, prevClose, todaysChangePerc,
 * and volume for every actively traded US ticker.
 * Requires Polygon "Stocks Starter" plan or higher.
 * Docs: https://polygon.io/docs/stocks/get_v2_snapshot_locale_us_markets_stocks_tickers
 */
export async function getFullMarketSnapshot() {
  const { data } = await client.get('/v2/snapshot/locale/us/markets/stocks/tickers');
  return (data?.tickers || []).map((t) => ({
    ticker: t.ticker,
    price: t.day?.c ?? t.lastTrade?.p ?? t.min?.c ?? null,
    prevClose: t.prevDay?.c ?? null,
    changePct: t.todaysChangePerc ?? null,
    // day.v = cumulative regular-session volume so far today
    dayVolume: t.day?.v ?? 0,
    // min.av = accumulated volume in the current minute bar's session (pre/post aware
    // depending on plan feed); we fall back to day.v when unavailable
    updated: t.updated ?? null,
  }));
}

/**
 * Daily aggregate bars for the trailing N sessions, used to compute the
 * 10-day average daily volume baseline for RVOL.
 * Docs: https://polygon.io/docs/stocks/get_v2_aggs_ticker__stocksticker__range__multiplier___timespan___from___to
 */
export async function getDailyAggs(ticker, fromDate, toDate) {
  const { data } = await client.get(
    `/v2/aggs/ticker/${encodeURIComponent(ticker)}/range/1/day/${fromDate}/${toDate}`,
    { params: { adjusted: 'true', sort: 'desc', limit: 30 } }
  );
  return (data?.results || []).map((bar) => ({
    date: bar.t,
    open: bar.o,
    close: bar.c,
    volume: bar.v,
  }));
}

/**
 * Ticker reference details, used as a proxy for float via
 * share_class_shares_outstanding / weighted_shares_outstanding.
 * IMPORTANT CAVEAT: Polygon does not expose true "free float" (which excludes
 * insider/institutional locked-up shares) on standard plans. shares_outstanding
 * is the closest available proxy. For production-grade float accuracy, pair
 * this with a dedicated float data vendor (e.g. Fintel, Nasdaq Data Link, or a
 * broker's fundamental data feed) and swap the implementation here.
 * Docs: https://polygon.io/docs/stocks/get_v3_reference_tickers__ticker
 */
export async function getTickerDetails(ticker) {
  const { data } = await client.get(`/v3/reference/tickers/${encodeURIComponent(ticker)}`);
  const r = data?.results;
  if (!r) return null;
  return {
    ticker: r.ticker,
    name: r.name,
    float:
      r.share_class_shares_outstanding ??
      r.weighted_shares_outstanding ??
      null,
    marketCap: r.market_cap ?? null,
  };
}

/**
 * Most recent news for a ticker (last N articles).
 * Docs: https://polygon.io/docs/stocks/get_v2_reference_news
 */
export async function getTickerNews(ticker, limit = 3) {
  const { data } = await client.get('/v2/reference/news', {
    params: { ticker, limit, order: 'desc', sort: 'published_utc' },
  });
  return (data?.results || []).map((n) => ({
    headline: n.title,
    source: n.publisher?.name || 'Unknown',
    url: n.article_url,
    publishedAt: n.published_utc,
  }));
}
