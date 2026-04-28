import { useEffect, useRef } from "react";
import { useDashboard } from "../store/dashboard";
import type { DashboardEvent } from "../types";

const WS_URL = `ws://${location.host}/ws`;

export function useWebSocket() {
  const applyEvent = useDashboard((s) => s.applyEvent);
  const setConnected = useDashboard((s) => s.setConnected);
  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let mounted = true;

    function connect() {
      if (!mounted) return;
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => { if (mounted) setConnected(true); };
      ws.onclose = () => {
        if (mounted) {
          setConnected(false);
          retryRef.current = setTimeout(connect, 3000);
        }
      };
      ws.onerror = () => ws.close();
      ws.onmessage = (e) => {
        try {
          const event = JSON.parse(e.data) as DashboardEvent;
          applyEvent(event);
        } catch { /* ignore */ }
      };
    }

    connect();
    return () => {
      mounted = false;
      if (retryRef.current) clearTimeout(retryRef.current);
      wsRef.current?.close();
    };
  }, [applyEvent, setConnected]);
}
