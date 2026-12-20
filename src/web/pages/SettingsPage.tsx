import { useEffect, useState } from 'react';
import { lastFour } from '../../shared/barcode';
import { money } from '../../shared/format';
import type { Card } from '../../shared/types';
import { MemberSettings } from '../components/MemberSettings';
import { api } from '../lib/api';
import { clearCache } from '../lib/cache';
import { notifyCardsChanged, useCards } from '../lib/cards';
import { runOnline } from '../lib/online';

export function SettingsPage() {
  const { pending } = useCards();
  const [archived, setArchived] = useState<Card[] | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => api<Card[]>('/cards?archived=1').then(setArchived).catch(() => setArchived(null));
  useEffect(() => { void load(); }, []);

  async function unarchive(c: Card) {
    setError(await runOnline(async () => {
      await api(`/cards/${c.id}`, { method: 'PUT', json: { name: c.name, archived: false } });
      notifyCardsChanged();
      await load();
    }));
  }

  async function logout() {
    setError(await runOnline(async () => {
      await api('/logout', { method: 'POST' });
      await clearCache();
      location.reload();
    }));
  }

  return (
    <>
      <MemberSettings />
      <div className="card">
        <h2>已封存的卡</h2>
        {archived === null && <p className="muted small">需要網路連線才能查看</p>}
        {archived?.length === 0 && <p className="muted small">沒有封存的卡</p>}
        <ul className="list-plain">
          {archived?.map((c) => (
            <li key={c.id}>
              <span style={{ flex: 1 }}>{c.name} <span className="muted small">末4碼 {lastFour(c.barcode1)} · {money(c.balance)} 元</span></span>
              <button type="button" className="btn" onClick={() => void unarchive(c)}>解除封存</button>
            </li>
          ))}
        </ul>
      </div>
      <div className="card">
        {!confirmLogout && (
          <button type="button" className="btn btn-danger block"
            onClick={() => (pending.length ? setConfirmLogout(true) : void logout())}>登出</button>
        )}
        {confirmLogout && (
          <>
            <p className="warning">還有 {pending.length} 筆扣款沒上傳，登出後會留在這支手機，下次登入再上傳。確定要登出嗎？</p>
            <div className="row">
              <button type="button" className="btn btn-danger" onClick={() => void logout()}>確定登出</button>
              <button type="button" className="btn" onClick={() => setConfirmLogout(false)}>取消</button>
            </div>
          </>
        )}
        {error && <p className="error">{error}</p>}
      </div>
    </>
  );
}
