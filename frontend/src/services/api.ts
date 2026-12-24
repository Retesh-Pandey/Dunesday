import { ComparisonResult, SimulationState, TransactionRecord } from '../types/simulation';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem('sietch.access-token');
  const headers = new Headers(options?.headers);
  headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, {
    headers,
    ...options,
  });
  if (!res.ok) {
    if (res.status === 401 && url !== '/api/auth/login') {
      localStorage.removeItem('sietch.access-token');
      window.dispatchEvent(new Event('sietch:unauthorized'));
    }
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  authConfig: () => requestJson<{ google_client_id: string }>('/api/auth/config'),
  login: (username: string, password: string) =>
    requestJson<{ access_token: string; token_type: string; username: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  me: () => requestJson<{ username: string }>('/api/auth/me'),
  logout: () => requestJson<void>('/api/auth/logout', { method: 'POST' }),
  register: (username: string, email: string, password: string) =>
    requestJson<{ access_token: string; token_type: string; username: string }>('/api/auth/register', {
      method: 'POST', body: JSON.stringify({ username, email, password }),
    }),
  googleLogin: (credential: string) =>
    requestJson<{ access_token: string; token_type: string; username: string }>('/api/auth/google', {
      method: 'POST', body: JSON.stringify({ credential }),
    }),
  forgotPassword: (identifier: string) =>
    requestJson<{ message: string }>('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ identifier }) }),
  resetPassword: (identifier: string, code: string, new_password: string) =>
    requestJson<{ message: string }>('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ identifier, code, new_password }) }),
  getState: () => requestJson<SimulationState>('/api/simulation/state'),
  start: () => requestJson<SimulationState>('/api/simulation/start', { method: 'POST' }),
  pause: () => requestJson<SimulationState>('/api/simulation/pause', { method: 'POST' }),
  step: () => requestJson<SimulationState>('/api/simulation/step', { method: 'POST' }),
  reset: (seed = 42) =>
    requestJson<SimulationState>('/api/simulation/reset', {
      method: 'POST',
      body: JSON.stringify({ seed }),
    }),
  setSpeed: (speed: number) =>
    requestJson<SimulationState>('/api/simulation/speed', {
      method: 'POST',
      body: JSON.stringify({ speed }),
    }),
  startDemo: () => requestJson<SimulationState>('/api/demo/start', { method: 'POST' }),
  stopDemo: () => requestJson<SimulationState>('/api/demo/stop', { method: 'POST' }),
  triggerScenario: (scenario: string) =>
    requestJson<SimulationState>(`/api/scenarios/${scenario}`, { method: 'POST' }),
  reviewTransaction: (id: string, decision: 'approved' | 'rejected' | 'reviewed') =>
    requestJson<TransactionRecord>(`/api/transactions/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }),
  runComparison: (seed = 42, duration_ticks = 60) =>
    requestJson<ComparisonResult>('/api/comparison/run', {
      method: 'POST',
      body: JSON.stringify({ seed, duration_ticks }),
    }),
};
