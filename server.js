import express from 'express';
import http from 'http';
import { WebSocketServer } from 'ws';
import { config, assertConfig } from './config.js';
import { runScanCycle } from './services/scanner.js';
import { logger } from './utils/logger.js';

assertConfig();

const app = express();

app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', config.corsOrigin);
  next();
});

let lastPayload = { results: [], newTickers: [], updatedAt: null };
let cycleCount = 0;
let lastError = null;

app.get('/health', (req, res) => {
  res.json({
    ok: true,
    cycleCount,
    lastUpdatedAt: lastPayload.updatedAt,
    lastMatchCount: lastPayload.results.length,
    lastError,
    connectedClients: wss?.clients?.size ?? 0,
  });
});

// REST fallback so the dashboard can render an initial state even before a WS message arrives
app.get('/api/screener', (req, res) => {
  res.json(lastPayload);
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: config.wsPath });

wss.on('connection', (ws) => {
  logger.info(`Client connected. Total clients: ${wss.clients.size}`);
  ws.send(JSON.stringify({ type: 'snapshot', ...lastPayload }));

  ws.on('close', () => logger.info(`Client disconnected. Total clients: ${wss.clients.size}`));
});

function broadcast(payload) {
  const msg = JSON.stringify(payload);
  wss.clients.forEach((client) => {
    if (client.readyState === client.OPEN) client.send(msg);
  });
}

async function tick() {
  const startedAt = Date.now();
  try {
    const { results, newTickers } = await runScanCycle();
    lastPayload = { results, newTickers, updatedAt: new Date().toISOString() };
    lastError = null;
    cycleCount += 1;

    broadcast({ type: 'snapshot', ...lastPayload });
    if (newTickers.length) {
      broadcast({ type: 'alert', tickers: newTickers, updatedAt: lastPayload.updatedAt });
    }

    logger.info(
      `Scan #${cycleCount} complete in ${Date.now() - startedAt}ms — ${results.length} match(es), ${newTickers.length} new`
    );
  } catch (err) {
    lastError = err.message;
    logger.error('Scan cycle failed:', err.message);
  } finally {
    setTimeout(tick, config.scanIntervalMs);
  }
}

server.listen(config.port, () => {
  logger.info(`HTTP + WebSocket server listening on port ${config.port} (ws path: ${config.wsPath})`);
  logger.info(`Scan interval: ${config.scanIntervalMs}ms`);
  tick();
});
