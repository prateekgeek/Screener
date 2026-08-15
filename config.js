import 'dotenv/config';

function num(name, fallback) {
  const v = process.env[name];
  return v === undefined || v === '' ? fallback : Number(v);
}

function str(name, fallback) {
  const v = process.env[name];
  return v === undefined || v === '' ? fallback : v;
}

export const config = {
  polygonApiKey: process.env.POLYGON_API_KEY || '',
  finnhubApiKey: process.env.FINNHUB_API_KEY || '',
  quoteProvider: str('QUOTE_PROVIDER', 'polygon'),
  newsProvider: str('NEWS_PROVIDER', 'polygon'),

  screener: {
    maxFloat: num('SCREENER_MAX_FLOAT', 20_000_000),
    floatHardCeiling: num('SCREENER_FLOAT_HARD_CEILING', 100_000_000),
    minPrice: num('SCREENER_MIN_PRICE', 1.0),
    maxPrice: num('SCREENER_MAX_PRICE', 20.0),
    minRvol: num('SCREENER_MIN_RVOL', 3.0),
    minChangePct: num('SCREENER_MIN_CHANGE_PCT', 8),
    minVolume: num('SCREENER_MIN_VOLUME', 100_000),
  },

  scanIntervalMs: num('SCAN_INTERVAL_MS', 15_000),
  floatCacheTtlMs: num('FLOAT_CACHE_TTL_MS', 86_400_000),
  newsCacheTtlMs: num('NEWS_CACHE_TTL_MS', 300_000),
  maxConcurrentRequests: num('MAX_CONCURRENT_REQUESTS', 5),

  port: num('PORT', 4000),
  wsPath: str('WS_PATH', '/ws'),
  corsOrigin: str('CORS_ORIGIN', 'http://localhost:3000'),
};

export function assertConfig() {
  const problems = [];
  if (config.quoteProvider === 'polygon' && !config.polygonApiKey) {
    problems.push('POLYGON_API_KEY is required when QUOTE_PROVIDER=polygon');
  }
  if (config.quoteProvider === 'finnhub' && !config.finnhubApiKey) {
    problems.push('FINNHUB_API_KEY is required when QUOTE_PROVIDER=finnhub');
  }
  if (config.newsProvider === 'polygon' && !config.polygonApiKey) {
    problems.push('POLYGON_API_KEY is required when NEWS_PROVIDER=polygon');
  }
  if (config.newsProvider === 'finnhub' && !config.finnhubApiKey) {
    problems.push('FINNHUB_API_KEY is required when NEWS_PROVIDER=finnhub');
  }
  if (problems.length) {
    // eslint-disable-next-line no-console
    console.error('\n[CONFIG ERROR] Fix your .env.local:\n - ' + problems.join('\n - ') + '\n');
    process.exit(1);
  }
}
