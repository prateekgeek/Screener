# Momentum Screener — Warrior Trading Style

A real-time low-float momentum stock screener implementing Ross Cameron's (Warrior
Trading) small-cap momentum criteria. Node/Express backend polls Polygon.io,
applies the filter stack, and streams matches to a Next.js/Tailwind dashboard
over WebSocket.

```
momentum-screener/
├── backend/
│   ├── package.json
│   ├── .env.local.example
│   └── src/
│       ├── server.js               # Express + WebSocket server, scan loop scheduler
│       ├── config.js                # env-driven config + validation
│       ├── services/
│       │   ├── scanner.js           # orchestrates one full scan cycle
│       │   ├── rvol.js              # relative volume calculation
│       │   ├── float.js             # float lookup + 24h cache
│       │   ├── news.js              # catalyst headline lookup + cache
│       │   └── providers/
│       │       ├── polygon.js       # Polygon.io REST adapter (primary)
│       │       └── finnhub.js       # Finnhub adapter (fallback / secondary)
│       └── utils/logger.js
└── frontend/
    ├── package.json
    ├── next.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── .env.local.example
    ├── app/
    │   ├── layout.jsx
    │   ├── page.jsx                 # dashboard shell
    │   └── globals.css
    ├── components/
    │   ├── ScreenerTable.jsx        # sortable, color-coded results table
    │   ├── AlertToggle.jsx
    │   └── StatusBar.jsx
    ├── hooks/useScreenerSocket.js   # WebSocket client + auto-reconnect
    └── lib/
        ├── format.js                # number/price/float formatters, color rules
        └── audioAlert.js            # Web Audio synthesized beep (no asset file)
```

## 1. Prerequisites

- Node.js ≥ 18.17
- A **Polygon.io** account on a plan that includes the full-market snapshot
  endpoint (`Stocks Starter` tier or higher). The free tier is rate-limited to
  5 req/min and cannot sustain a continuous scanner.
- Optionally a **Finnhub** key as a secondary/fallback data source.

## 2. Backend setup

```bash
cd backend
npm install
cp .env.local.example .env.local
# edit .env.local and set POLYGON_API_KEY (and FINNHUB_API_KEY if using fallback)
npm run dev
```

The server starts on `http://localhost:4000`, immediately runs a scan cycle,
and repeats every `SCAN_INTERVAL_MS` (default 15s). Endpoints:

- `GET /health` — process/scan health check
- `GET /api/screener` — last computed snapshot (REST fallback for initial page load)
- `WS /ws` — live feed; emits `{type:"snapshot", results, newTickers, updatedAt}`
  on every cycle and `{type:"alert", tickers}` whenever a ticker newly qualifies

## 3. Frontend setup

```bash
cd frontend
npm install
cp .env.local.example .env.local
# defaults already point at http://localhost:4000 / ws://localhost:4000/ws
npm run dev
```

Open `http://localhost:3000`.

## 4. Run with Docker Compose (alternative to steps 2–3)

If you'd rather not run two `npm run dev` terminals, use the included
`docker-compose.yml` to build and start both services with one command.

```bash
cd momentum-screener
cp backend/.env.local.example backend/.env.local
# edit backend/.env.local and set POLYGON_API_KEY (required)

docker compose up --build
```

- Backend → `http://localhost:4000`
- Frontend → `http://localhost:3000`

Notes on the compose setup:
- The backend container reads its config from `backend/.env.local` via
  `env_file:` — create that file before running `up`, or the container will
  start with an unconfigured `POLYGON_API_KEY` and exit via `assertConfig()`.
- The frontend's `NEXT_PUBLIC_*` variables are baked into the JS bundle at
  **build time** (Next.js requirement), so they're passed as Docker build
  `args` in `docker-compose.yml` rather than read from `frontend/.env.local`
  at runtime. If you change the backend's host/port, update the `args` block
  in `docker-compose.yml` and rebuild with `docker compose up --build`.
- Stop everything with `docker compose down`. Add `-v` to also drop the
  network. Logs: `docker compose logs -f backend` (or `frontend`).
- For a production deploy where frontend and backend run on different hosts,
  set the `args` to the backend's public URL (e.g.
  `https://screener-api.yourdomain.com`) before building.

## 5. How the filter pipeline works (cost-conscious design)

Polling every ticker on the market for float + 10-day volume history on every
cycle would blow through API rate limits in seconds. The scanner therefore
runs in two stages:

1. **Cheap filter** — one full-market snapshot call returns price, day change
   %, and cumulative day volume for every US ticker. Price range, change %,
   and min-volume are checked here for free (no per-ticker calls).
2. **Expensive filter** — only the handful of survivors get per-ticker calls
   for float (`/v3/reference/tickers`, cached 24h since shares outstanding
   rarely changes intraday) and 10-day daily aggregates (for RVOL). Both run
   with bounded concurrency (`MAX_CONCURRENT_REQUESTS`) via `p-limit` to
   respect your plan's rate limit.
3. News/catalyst headlines are fetched only for tickers that pass every
   numeric filter, and are cached for `NEWS_CACHE_TTL_MS`.

## 6. Known limitations (read before trading on this)

- **Float ≠ shares outstanding.** Polygon (and most vendors below the
  professional tier) do not expose true free float, which excludes
  insider/institutional locked shares. `share_class_shares_outstanding` is
  used as a proxy. For production accuracy, integrate a dedicated float data
  vendor and swap `services/float.js`.
- **RVOL approximation.** RVOL here is *today's cumulative volume ÷ trailing
  10-session average full-day volume* — not time-of-day normalized. It will
  under-report RVOL early in the pre-market session relative to a "true"
  same-time-of-day comparison. See the doc comment in `services/rvol.js` for
  how to extend it with minute-level historical bars.
- **Pre-market volume.** Polygon's snapshot `day.v` field reflects the
  configured session type on your plan. Confirm with your Polygon plan
  whether pre-market volume is included, and adjust `getFullMarketSnapshot`
  if you need to explicitly sum extended-hours minute bars.
- This tool surfaces candidates matching a mechanical rule set. It is not
  investment advice, and it does not replace manual verification of price,
  float, and halts before placing a trade.

## 7. Extending to a WebSocket-native feed

For lower latency than REST polling, Polygon also offers a streaming
WebSocket API (`wss://socket.polygon.io/stocks`) for trades/quotes/minute
aggregates. A natural next step is to subscribe to aggregate-per-minute (`AM.*`)
events for the current candidate list and recompute change%/volume from the
stream instead of re-polling the snapshot endpoint every cycle — this repo
uses REST polling first because it's simpler to reason about and rate-limit,
and leaves the streaming upgrade as a documented extension point in
`services/providers/polygon.js`.
