import React, { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { LogOut, Moon, Pause, Play, RotateCcw, Shield, Sun } from 'lucide-react';
import { useSimulation } from './hooks/useSimulation';
import LoginScreen from './components/LoginScreen';
import { api } from './services/api';
import CommandOverview from './pages/CommandOverview';
import DecisionHistory from './pages/DecisionHistory';
import ResourceManagement from './pages/ResourceManagement';
import StrategyLab from './pages/StrategyLab';
import ThreatIntelligence from './pages/ThreatIntelligence';
import TransactionMonitor from './pages/TransactionMonitor';

const NAV_ITEMS = [
  { to: '/', label: 'Command Overview' },
  { to: '/threats', label: 'Threat Intelligence' },
  { to: '/resources', label: 'Resource Management' },
  { to: '/transactions', label: 'Transaction Monitor' },
  { to: '/strategy', label: 'Strategy Lab' },
  { to: '/decisions', label: 'Decision History' },
];

export default function App() {
  const [sessionUser, setSessionUser] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [googleClientId, setGoogleClientId] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    localStorage.getItem('sietch.theme.v2') === 'dark' ? 'dark' : 'light',
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem('sietch.theme.v2', theme);
  }, [theme]);
  useEffect(() => {
    api.authConfig().then(({ google_client_id }) => setGoogleClientId(google_client_id)).catch(() => setGoogleClientId(''));
    const onUnauthorized = () => {
      localStorage.removeItem('sietch.access-token');
      setSessionUser(null);
    };
    window.addEventListener('sietch:unauthorized', onUnauthorized);
    if (!localStorage.getItem('sietch.access-token')) {
      setAuthReady(true);
      return () => window.removeEventListener('sietch:unauthorized', onUnauthorized);
    }
    api.me().then(({ username }) => setSessionUser(username)).catch(() => {
      localStorage.removeItem('sietch.access-token');
      setSessionUser(null);
    }).finally(() => setAuthReady(true));
    return () => window.removeEventListener('sietch:unauthorized', onUnauthorized);
  }, []);
  useEffect(() => {
    const main = document.querySelector('main');
    if (!sessionUser || !main || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const selector = `main [class~="bg-[#14191E]"][class*="border-2"]`;
    let frame = 0;
    const updatePanels = () => {
      frame = 0;
      const viewportCenter = window.innerHeight * 0.5;
      main.querySelectorAll<HTMLElement>(selector).forEach((panel) => {
        const rect = panel.getBoundingClientRect();
        const halfTravel = (window.innerHeight + rect.height) / 2;
        const position = Math.max(-1, Math.min(1, (viewportCenter - (rect.top + rect.height / 2)) / halfTravel));
        const angle = position * 4.8;
        panel.style.setProperty('--cylinder-tilt', `${angle.toFixed(2)}deg`);
        panel.style.setProperty('--cylinder-depth', `${(Math.abs(angle) * 0.9).toFixed(1)}px`);
        panel.style.setProperty('--cylinder-scale', (1 - Math.abs(position) * 0.012).toFixed(3));
        panel.classList.add('cylinder-panel');
      });
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(updatePanels);
    };
    const observer = new MutationObserver(schedule);
    observer.observe(main, { childList: true, subtree: true });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) window.cancelAnimationFrame(frame);
      main.querySelectorAll('.cylinder-panel').forEach((panel) => panel.classList.remove('cylinder-panel'));
    };
  }, [sessionUser]);
  const signIn = async (username: string, password: string) => {
    const result = await api.login(username, password);
    localStorage.setItem('sietch.access-token', result.access_token);
    setSessionUser(result.username);
    setAuthReady(true);
  };
  const acceptSession = (result: { access_token: string; username: string }) => {
    localStorage.setItem('sietch.access-token', result.access_token);
    setSessionUser(result.username);
    setAuthReady(true);
  };
  const register = async (username: string, email: string, password: string) => acceptSession(await api.register(username, email, password));
  const signInWithGoogle = async (credential: string) => acceptSession(await api.googleLogin(credential));
  const requestPasswordReset = async (identifier: string) => { await api.forgotPassword(identifier); };
  const resetPassword = async (identifier: string, code: string, password: string) => { await api.resetPassword(identifier, code, password); };
  const signOut = async () => {
    try { await api.logout(); } catch { /* Expired sessions are cleared locally too. */ }
    localStorage.removeItem('sietch.access-token');
    setSessionUser(null);
  };
  const toggleTheme = () => setTheme((current) => current === 'dark' ? 'light' : 'dark');
  const {
    state,
    loading,
    error,
    wsConnected,
    start,
    pause,
    step,
    reset,
    setSpeed,
    startDemo,
    triggerScenario,
    reviewTx,
  } = useSimulation(Boolean(sessionUser));

  return (
    <BrowserRouter>
      {!authReady ? (
        <div className="min-h-screen flex items-center justify-center bg-[#0B0E11] text-[#E5E7EB] font-mono text-sm">Verifying operator session…</div>
      ) : !sessionUser ? (
        <LoginScreen onLogin={signIn} onRegister={register} onGoogle={signInWithGoogle} onForgot={requestPasswordReset} onReset={resetPassword} googleClientId={googleClientId} theme={theme} onToggleTheme={toggleTheme} />
      ) : (
      <div className="min-h-screen desert-texture bg-[#0B0E11] text-[#E5E7EB] flex flex-col">
        {/* Command Header */}
        <header className="sticky top-0 z-40 bg-[#14191E] border-b-2 border-[#293038]">
          <div className="max-w-[1480px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            {/* Logo & Colony ID */}
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-[#0B0E11] border-2 border-[#D9A441] flex items-center justify-center">
                <Shield className="w-5 h-5 text-[#D9A441]" />
              </div>
              <div>
                <div className="font-display text-lg font-bold tracking-wider uppercase leading-none text-[#E5E7EB]">
                  SIETCH COMMAND
                </div>
                <div className="text-[10px] font-mono tracking-widest text-[#D9A441] mt-0.5">
                  ARRAKIS / COLONY 01
                </div>
              </div>
            </div>

            {/* Status, Clock, Start/Pause, Reset */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="px-2.5 py-1.5 bg-[#0B0E11] border border-[#293038] text-[11px] font-mono flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    state?.running ? 'bg-[#22C55E]' : 'bg-[#F59E0B]'
                  }`}
                />
                <span>{state?.running ? 'RUNNING' : 'PAUSED'}</span>
                <span className="text-[#9CA3AF]">|</span>
                <span className="text-[#38BDF8]">T+{state?.tick ?? 0}</span>
                <span className="text-[#9CA3AF]">|</span>
                <span className={wsConnected ? 'text-[#22C55E]' : 'text-[#9CA3AF]'}>
                  {wsConnected ? 'WS LIVE' : 'POLL'}
                </span>
              </div>

              <button
                type="button"
                onClick={state?.running ? pause : start}
                disabled={!state}
                className="cmd-btn cmd-btn-active px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5"
              >
                {state?.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{state?.running ? 'Pause' : 'Start'}</span>
              </button>

              <button type="button" onClick={toggleTheme} aria-pressed={theme === 'light'} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} className="cmd-btn px-2.5 py-1.5 bg-[#0B0E11] text-[#D9A441] inline-flex items-center gap-1.5">
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5"/> : <Moon className="w-3.5 h-3.5"/>}
                <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
              </button>

              <span className="operator-chip hidden lg:inline-flex items-center px-2 py-1.5 border border-[#293038] text-[10px] font-mono text-[#9CA3AF]">{sessionUser}</span>
              <button type="button" onClick={signOut} title="Sign out" aria-label="Sign out" className="cmd-btn px-2.5 py-1.5 bg-[#0B0E11] text-[#9CA3AF] inline-flex items-center gap-1.5"><LogOut className="w-3.5 h-3.5"/><span className="hidden sm:inline">Sign out</span></button>

              <button
                type="button"
                onClick={() => reset(42)}
                disabled={!state}
                className="cmd-btn px-3.5 py-1.5 text-xs bg-[#0B0E11] text-[#E5E7EB] inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav
            aria-label="Primary"
            className="max-w-[1480px] mx-auto px-4 border-t border-[#293038] flex overflow-x-auto gap-1 py-1.5"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `cmd-btn px-3 py-1.5 text-[11px] whitespace-nowrap ${
                    isActive
                      ? 'cmd-btn-active'
                      : 'bg-[#0B0E11] text-[#9CA3AF] hover:text-[#E5E7EB]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>

        {/* Main Content */}
        <main className="flex-1 max-w-[1480px] w-full mx-auto px-4 py-5">
          {loading && !state && (
            <div className="bg-[#14191E] border-2 border-[#293038] p-10 text-center font-mono text-sm">
              Connecting to Sietch Command Simulation Engine...
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 p-4 border-2 border-[#EF4444] bg-[#EF4444]/10 text-xs font-mono text-[#EF4444]"
            >
              Backend connection notice: {error}
            </div>
          )}

          {state && (
            <Routes>
              <Route
                path="/"
                element={
                  <CommandOverview
                    state={state}
                    onSetSpeed={setSpeed}
                    onStep={step}
                    onTriggerScenario={triggerScenario}
                    onStartDemo={startDemo}
                  />
                }
              />
              <Route path="/threats" element={<ThreatIntelligence state={state} />} />
              <Route path="/resources" element={<ResourceManagement state={state} />} />
              <Route
                path="/transactions"
                element={<TransactionMonitor state={state} onReviewTx={reviewTx} />}
              />
              <Route path="/strategy" element={<StrategyLab />} />
              <Route path="/decisions" element={<DecisionHistory state={state} />} />
            </Routes>
          )}
        </main>
      </div>
      )}
    </BrowserRouter>
  );
}
