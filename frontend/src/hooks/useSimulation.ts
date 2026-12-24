import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import { SimulationState } from '../types/simulation';

export function useSimulation(enabled = true) {
  const [state, setState] = useState<SimulationState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  const refreshState = useCallback(async () => {
    try {
      const data = await api.getState();
      setState(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect to Sietch Command backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setState(null);
      setLoading(false);
      setWsConnected(false);
      return;
    }
    refreshState();

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const token = localStorage.getItem('sietch.access-token');
    const wsUrl = `${protocol}//${window.location.host}/ws/simulation?token=${encodeURIComponent(token ?? '')}`;
    let ws: WebSocket | null = null;
    let pollTimer: number | null = null;

    try {
      ws = new WebSocket(wsUrl);
      ws.onopen = () => setWsConnected(true);
      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data) as SimulationState;
          setState(parsed);
          setError(null);
          setLoading(false);
        } catch {
          // ignore malformed frames
        }
      };
      ws.onclose = () => {
        setWsConnected(false);
        pollTimer = window.setInterval(refreshState, 2000);
      };
      ws.onerror = () => {
        setWsConnected(false);
      };
    } catch {
      pollTimer = window.setInterval(refreshState, 2000);
    }

    return () => {
      if (ws) ws.close();
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [enabled, refreshState]);

  const runAction = async (fn: () => Promise<SimulationState>) => {
    try {
      const next = await fn();
      setState(next);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    }
  };

  return {
    state,
    loading,
    error,
    wsConnected,
    refreshState,
    start: () => runAction(api.start),
    pause: () => runAction(api.pause),
    step: () => runAction(api.step),
    reset: (seed = 42) => runAction(() => api.reset(seed)),
    setSpeed: (speed: number) => runAction(() => api.setSpeed(speed)),
    startDemo: () => runAction(api.startDemo),
    stopDemo: () => runAction(api.stopDemo),
    triggerScenario: (scenario: string) => runAction(() => api.triggerScenario(scenario)),
    reviewTx: async (id: string, decision: 'approved' | 'rejected' | 'reviewed') => {
      await api.reviewTransaction(id, decision);
      await refreshState();
    },
  };
}
