import { useState } from 'react';
import type { Entry } from '../../shared/types';
import { isValidDate } from '../../shared/validate';
import { api } from '../lib/api';
import { useMemberChoice } from '../lib/me';
import { runOnline } from '../lib/online';
import { AmountInput, parseAmount } from './AmountInput';
import { MemberPicker } from './MemberPicker';

interface Props { entry: Entry; onDone: () => void; onClose: () => void }

/** 編輯或刪除一筆紀錄。校正紀錄只能刪除或改日期、備註。 */
export function EntryEditor({ entry, onDone, onClose }: Props) {
  const [amount, setAmount] = useState(String(Math.abs(entry.amount)));
  const [date, setDate] = useState(entry.date);
  const [note, setNote] = useState(entry.note);
  const [memberId, setMemberId] = useMemberChoice(entry.member_id);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isSpend = entry.kind === 'spend';

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(await runOnline(async () => { await fn(); onDone(); }));
    setBusy(false);
  }

  const save = () => {
    const n = isSpend ? parseAmount(amount) : entry.amount;
    if (!n) return setError('請輸入金額');
    if (!isValidDate(date)) return setError('日期格式錯誤');
    void run(() => api(`/entries/${entry.id}`, { method: 'PUT', json: { kind: entry.kind, amount: n, date, note, client_id: null, member_id: memberId } }));
  };

  return (
    <div className="sheet" role="dialog" aria-label="編輯紀錄">
      <h2>{isSpend ? '編輯扣款' : '校正紀錄'}</h2>
      {isSpend
        ? <label className="field"><span>金額</span><AmountInput value={amount} onChange={setAmount} /></label>
        : <p className="muted">校正 {entry.amount > 0 ? '+' : ''}{entry.amount} 元</p>}
      {isSpend && <MemberPicker label="誰用的" value={memberId} onChange={setMemberId} />}
      <label className="field"><span>日期</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label className="field"><span>備註</span><input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></label>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>儲存</button>
        <button type="button" className="btn btn-danger" disabled={busy}
          onClick={() => void run(() => api(`/entries/${entry.id}`, { method: 'DELETE' }))}>刪除</button>
        <button type="button" className="btn" onClick={onClose}>取消</button>
      </div>
    </div>
  );
}
