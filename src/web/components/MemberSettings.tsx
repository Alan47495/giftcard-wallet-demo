import { useEffect, useState } from 'react';
import type { Member } from '../../shared/types';
import { api } from '../lib/api';
import { notifyCardsChanged, useCards } from '../lib/cards';
import { getMe, setMe } from '../lib/me';
import { runOnline } from '../lib/online';

/** 設定頁：這支手機是誰，以及新增／改名／刪除使用者。 */
export function MemberSettings() {
  const { members } = useCards();
  const [me, setMeState] = useState(getMe);
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [deleting, setDeleting] = useState<Member | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onMe = () => setMeState(getMe());
    addEventListener('mechange', onMe);
    return () => removeEventListener('mechange', onMe);
  }, []);

  const run = async (fn: () => Promise<void>) => {
    const err = await runOnline(async () => { await fn(); notifyCardsChanged(); });
    setError(err);
    return err === null;
  };

  async function add() {
    if (!newName.trim()) return;
    const ok = await run(async () => {
      const m = await api<Member>('/members', { json: { name: newName } });
      if (members.length === 0 && getMe() === null) setMe(m.id); // 第一位使用者預設就是這支手機
    });
    if (ok) setNewName('');
  }

  async function rename() {
    if (!editing) return;
    if (await run(() => api(`/members/${editing.id}`, { method: 'PUT', json: { name: editing.name } }))) setEditing(null);
  }

  async function remove(m: Member) {
    if (await run(() => api(`/members/${m.id}`, { method: 'DELETE' }))) {
      if (getMe() === m.id) setMe(null);
      setDeleting(null);
    }
  }

  return (
    <div className="card">
      <h2>使用者</h2>
      <p className="muted small">大家共用同一組密碼和卡片。加卡、扣款時可以選是誰，統計會分開算。</p>

      {members.length > 0 && (
        <label className="field"><span>這支手機是誰（加卡、扣款時預設選這位）</span>
          <select value={members.some((m) => m.id === me) ? me! : ''} onChange={(e) => setMe(e.target.value ? Number(e.target.value) : null)}>
            <option value="">未指定</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
      )}

      <ul className="list-plain">
        {members.map((m) => (
          <li key={m.id}>
            {editing?.id === m.id ? (
              <>
                <input value={editing.name} maxLength={10} autoFocus onChange={(e) => setEditing({ id: m.id, name: e.target.value })} />
                <button type="button" className="btn btn-primary" onClick={() => void rename()}>儲存</button>
                <button type="button" className="btn" onClick={() => setEditing(null)}>取消</button>
              </>
            ) : deleting?.id === m.id ? (
              <>
                <span style={{ flex: 1 }} className="small">刪除「{m.name}」？他加的卡和扣款會保留，改成未指定。</span>
                <button type="button" className="btn btn-danger" onClick={() => void remove(m)}>刪除</button>
                <button type="button" className="btn" onClick={() => setDeleting(null)}>取消</button>
              </>
            ) : (
              <>
                <span style={{ flex: 1 }}>{m.name}{m.id === me && <span className="badge">這支手機</span>}</span>
                <button type="button" className="btn" onClick={() => { setDeleting(null); setEditing({ id: m.id, name: m.name }); }}>改名</button>
                <button type="button" className="btn btn-danger" onClick={() => { setEditing(null); setDeleting(m); }}>刪除</button>
              </>
            )}
          </li>
        ))}
      </ul>

      <div className="row" style={{ marginTop: 10 }}>
        <input value={newName} maxLength={10} placeholder="新增使用者，例如：媽媽" onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void add(); }} />
        <button type="button" className="btn btn-primary" disabled={!newName.trim()} onClick={() => void add()}>新增</button>
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
