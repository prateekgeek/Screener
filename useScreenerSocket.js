'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:4000/ws';
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000';
const RECONNECT_DELAY_MS = 3000;

export function useScreenerSocket({ onAlert } = {}) {
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('connecting'); // connecting | open | closed
  const [updatedAt, setUpdatedAt] = useState(null);
  const wsRef = useRef(null);
  const reconnectTimer = useRef(null);
  const onAlertRef = useRef(onAlert);
  onAlertRef.current = onAlert;

  const fetchInitialSnapshot = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/screener`);
      const data = await res.json();
      if (data?.results) {
        setResults(data.results);
        setUpdatedAt(data.updatedAt);
      }
    } catch {
      // backend not reachable yet; WS connection attempt will surface status
    }
  }, []);

  useEffect(() => {
    fetchInitialSnapshot();

    function connect() {
      setStatus('connecting');
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => setStatus('open');

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'snapshot') {
            setResults(msg.results || []);
            setUpdatedAt(msg.updatedAt);
          } else if (msg.type === 'alert') {
            onAlertRef.current?.(msg.tickers || []);
          }
        } catch {
          // ignore malformed frame
        }
      };

      ws.onclose = () => {
        setStatus('closed');
        reconnectTimer.current = setTimeout(connect, RECONNECT_DELAY_MS);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    return () => {
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [fetchInitialSnapshot]);

  return { results, status, updatedAt };
}
