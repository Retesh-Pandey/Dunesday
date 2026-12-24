import { FormEvent, useEffect, useRef, useState } from 'react';
import { LoaderCircle, LockKeyhole, Mail, Moon, Shield, Sun, UserRoundPlus } from 'lucide-react';

type Props = {
  onLogin: (username: string, password: string) => Promise<void>;
  onRegister: (username: string, email: string, password: string) => Promise<void>;
  onGoogle: (credential: string) => Promise<void>;
  onForgot: (identifier: string) => Promise<void>;
  onReset: (identifier: string, code: string, password: string) => Promise<void>;
  googleClientId: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
};

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void;
          renderButton: (element: HTMLElement, options: Record<string, string | number>) => void;
        };
      };
    };
  }
}

type Mode = 'login' | 'register' | 'forgot' | 'reset';

export default function LoginScreen({ onLogin, onRegister, onGoogle, onForgot, onReset, googleClientId, theme, onToggleTheme }: Props) {
  const [mode, setMode] = useState<Mode>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const googleCallback = useRef(onGoogle);
  const googleButton = useRef<HTMLDivElement>(null);
  useEffect(() => { googleCallback.current = onGoogle; }, [onGoogle]);

  useEffect(() => {
    if (!googleClientId || mode !== 'login' || !googleButton.current) return;
    const element = googleButton.current;
    const render = () => {
      if (!window.google || !element.isConnected) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async ({ credential }) => {
          setBusy(true); setError('');
          try { await googleCallback.current(credential); }
          catch (err) { setError(err instanceof Error ? err.message : 'Google sign-in failed.'); }
          finally { setBusy(false); }
        },
      });
      element.replaceChildren();
      window.google.accounts.id.renderButton(element, { theme: theme === 'light' ? 'filled_blue' : 'outline', size: 'large', shape: 'rectangular', width: 320, text: 'continue_with' });
    };
    if (window.google) { render(); return; }
    let script = document.querySelector<HTMLScriptElement>('script[data-google-identity]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.dataset.googleIdentity = 'true';
      script.onerror = () => setError('Google sign-in could not load. Check the connection and try again.');
      document.head.appendChild(script);
    }
    script.addEventListener('load', render);
    return () => script?.removeEventListener('load', render);
  }, [googleClientId, mode, theme]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      if (mode === 'login') await onLogin(username.trim(), password);
      else if (mode === 'register') await onRegister(username.trim(), email.trim(), password);
      else if (mode === 'forgot') { await onForgot(username.trim()); setNotice('If that account exists, a six-digit code was sent to its linked email. It is valid for 10 minutes.'); setMode('reset'); }
      else { await onReset(username.trim(), code.trim(), password); setNotice('Password updated. Sign in with your new password.'); setPassword(''); setCode(''); setMode('login'); }
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Request failed. Check the backend and try again.';
      try { setError(JSON.parse(raw).detail ?? raw); } catch { setError(raw); }
    } finally { setBusy(false); }
  }

  const title = mode === 'login' ? 'Sign in to the sietch' : mode === 'register' ? 'Create an operator account' : mode === 'forgot' ? 'Reset your password' : 'Enter your reset code';
  return (
    <main className="login-page desert-texture min-h-screen flex items-center justify-center px-4 py-16 relative">
      <button type="button" onClick={onToggleTheme} aria-pressed={theme === 'light'} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} className="login-theme cmd-btn absolute right-4 top-4 px-3 py-2 bg-[#14191E] text-[#D9A441] flex items-center gap-2">{theme === 'dark' ? <Sun size={15}/> : <Moon size={15}/>}<span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span></button>
      <section className="login-card w-full max-w-md bg-[#14191E] border-2 border-[#293038] p-7 sm:p-9">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-11 h-11 border-2 border-[#D9A441] bg-[#0B0E11] flex items-center justify-center"><Shield className="w-6 h-6 text-[#D9A441]" /></div>
          <div><div className="font-display text-lg tracking-widest font-bold">SIETCH COMMAND</div><div className="text-[10px] font-mono tracking-widest text-[#D9A441] mt-1">ARRAKIS / COLONY 01</div></div>
        </div>
        <div className="text-[10px] font-mono tracking-[0.2em] text-[#D9A441]">COMMANDER ACCESS</div>
        <h1 className="font-display text-2xl font-bold mt-2">{title}</h1>
        <p className="text-sm text-[#9CA3AF] mt-2 mb-6">{mode === 'register' ? 'Register an operator ID and linked email for colony access.' : mode === 'forgot' || mode === 'reset' ? 'We will send a one-time code to the email linked to this operator account.' : 'Sign in to access the live simulation and colony records.'}</p>

        {mode === 'login' && <div className="google-auth-block mb-5">{googleClientId ? <><div ref={googleButton} className="google-button flex justify-center min-h-[42px]"/><p className="text-[10px] text-center text-[#9CA3AF] mt-2">Continue with your Google account</p></> : <><button type="button" className="google-fallback cmd-btn w-full py-2.5 bg-[#fffdf2] text-[#4a2036] inline-flex items-center justify-center gap-2" onClick={() => setError('Google sign-in is not configured yet. Add SIETCH_GOOGLE_CLIENT_ID to the backend environment.')}><span className="google-mark">G</span>Continue with Google</button><p className="text-[10px] text-center text-[#9CA3AF] mt-2">Google option · setup required</p></>}</div>}

        {mode === 'login' && <div className="login-divider flex items-center gap-3 mb-5"><span/><small>OR USE OPERATOR PASSWORD</small><span/></div>}
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-xs font-mono text-[#9CA3AF]">{mode === 'forgot' || mode === 'reset' ? 'OPERATOR ID OR LINKED EMAIL' : 'OPERATOR ID'}<input autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} className="login-input mt-2 w-full px-3 py-3 bg-[#0B0E11] border-2 border-[#293038] text-sm" /></label>
          {mode === 'register' && <label className="block text-xs font-mono text-[#9CA3AF]">LINKED EMAIL<input autoComplete="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="login-input mt-2 w-full px-3 py-3 bg-[#0B0E11] border-2 border-[#293038] text-sm" /></label>}
          {mode === 'reset' && <label className="block text-xs font-mono text-[#9CA3AF]">6-DIGIT EMAIL CODE<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} className="login-input mt-2 w-full px-3 py-3 bg-[#0B0E11] border-2 border-[#293038] text-sm tracking-[0.35em]" /></label>}
          {(mode === 'login' || mode === 'register' || mode === 'reset') && <label className="block text-xs font-mono text-[#9CA3AF]">{mode === 'reset' ? 'NEW PASSWORD' : 'PASSWORD'}<input autoComplete={mode === 'login' ? 'current-password' : 'new-password'} type="password" minLength={mode === 'login' ? 1 : 10} required value={password} onChange={(e) => setPassword(e.target.value)} className="login-input mt-2 w-full px-3 py-3 bg-[#0B0E11] border-2 border-[#293038] text-sm" />{mode !== 'login' && <small className="block mt-1 normal-case tracking-normal">Use at least 10 characters.</small>}</label>}
          {error && <div role="alert" className="p-3 border border-[#EF4444]/60 bg-[#EF4444]/10 text-xs text-[#EF8A7F]">{error}</div>}
          {notice && <div role="status" className="p-3 border border-[#22C55E]/40 bg-[#22C55E]/10 text-xs text-[#86c79b]">{notice}</div>}
          <button type="submit" disabled={busy} className="cmd-btn cmd-btn-active w-full py-3 mt-2 flex justify-center items-center gap-2 disabled:opacity-60">{busy ? <LoaderCircle className="w-4 h-4 animate-spin"/> : mode === 'register' ? <UserRoundPlus className="w-4 h-4"/> : mode === 'forgot' ? <Mail className="w-4 h-4"/> : <LockKeyhole className="w-4 h-4"/>}{busy ? 'PLEASE WAIT' : mode === 'login' ? 'SIGN IN' : mode === 'register' ? 'CREATE ACCOUNT' : mode === 'forgot' ? 'SEND RESET CODE' : 'UPDATE PASSWORD'}</button>
        </form>

        <div className="login-links flex flex-wrap justify-between gap-x-3 gap-y-2 mt-5 text-xs">
          {mode === 'login' && <><button type="button" onClick={() => { setMode('register'); setError(''); setNotice(''); }} className="font-semibold">Create account</button><button type="button" onClick={() => { setMode('forgot'); setError(''); setNotice(''); }} className="font-semibold">Forgot password?</button></>}
          {mode !== 'login' && <button type="button" onClick={() => { setMode('login'); setError(''); setNotice(''); }} className="font-semibold">← Back to sign in</button>}
          {mode === 'reset' && <button type="button" onClick={() => { setMode('forgot'); setError(''); }} className="font-semibold">Send a new code</button>}
        </div>
        {mode === 'login' && <p className="text-[10px] text-center text-[#9CA3AF] mt-5">Local demo: <b>commander</b> · <b>Arrakis2049!</b></p>}
        <div className="login-foot mt-6 pt-4 border-t border-[#293038] text-[10px] font-mono text-[#7F8991]">LOCAL OPERATOR SESSION · EXPIRES AFTER 8 HOURS</div>
      </section>
    </main>
  );
}
