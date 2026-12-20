import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';

/** onCancel：有快取的卡片時可以返回，繼續看條碼（例如在店裡沒網路時誤點了重新登入）。 */
export function LoginPage({ onLogin, onCancel }: { onLogin: () => Promise<void>; onCancel?: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/login', { json: { password } });
      await onLogin();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="login" onSubmit={submit}>
      <h1>🎁 禮品卡</h1>
      <input type="password" autoComplete="current-password" placeholder="密碼" autoFocus
        value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="btn btn-primary block" disabled={busy || !password}>{busy ? '登入中…' : '登入'}</button>
      {error && <p className="error">{error}</p>}
      {onCancel && <button type="button" className="btn block" onClick={onCancel}>返回卡片</button>}
    </form>
  );
}
