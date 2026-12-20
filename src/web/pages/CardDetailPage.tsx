import { useCallback, useEffect, useState } from 'react';
import { todayTaipei } from '../../shared/dates';
import { dateLabel, money } from '../../shared/format';
import type { Entry, EntryInput } from '../../shared/types';
import { isValidDate } from '../../shared/validate';
import { AmountInput, parseAmount } from '../components/AmountInput';
import { BarcodeView } from '../components/BarcodeView';
import { EntryEditor } from '../components/EntryEditor';
import { MemberPicker } from '../components/MemberPicker';
import { api } from '../lib/api';
import { getCachedEntries, removeCachedCard, setCachedEntries } from '../lib/cache';
import { notifyCardsChanged, useCards } from '../lib/cards';
import { memberName, useMemberChoice } from '../lib/me';
import { runOnline } from '../lib/online';
import { dropPendingForCard, localBalance, submitSpend } from '../lib/queue';
import { navigate } from '../lib/route';
import { showToast } from '../lib/toast';
import { useWakeLock } from '../lib/wakeLock';

type Panel = 'spend' | 'adjust' | 'rename' | 'delete' | null;

const signed = (e: Pick<Entry, 'kind' | 'amount'>) =>
  e.kind === 'spend' ? `-${money(e.amount)}` : `${e.amount > 0 ? '+' : '-'}${money(Math.abs(e.amount))}`;

export function CardDetailPage({ id }: { id: number }) {
  const { cards, members, pending } = useCards();
  const card = cards.find((c) => c.id === id);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [panel, setPanel] = useState<Panel>(null);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  useWakeLock(true);

  const loadEntries = useCallback(async () => {
    try {
      const list = await api<Entry[]>(`/cards/${id}/entries`);
      setEntries(list);
      await setCachedEntries(id, list);
    } catch { /* 離線或未登入：沿用快取 */ }
  }, [id]);

  useEffect(() => {
    getCachedEntries(id).then(setEntries);
    void loadEntries();
  }, [id, loadEntries]);

  const changed = () => {
    setPanel(null);
    setEditing(null);
    void loadEntries();
    notifyCardsChanged();
  };

  if (!card) return <p className="muted">找不到這張卡。<a href="#/cards">回卡片清單</a></p>;

  const balance = localBalance(card, pending);
  const myPending = pending.filter((p) => p.card_id === id);
  const barcodes = (
    <>
      <BarcodeView barcode={{ text: card.barcode1, format: card.barcode1_format }} />
      <BarcodeView barcode={{ text: card.barcode2, format: card.barcode2_format }} />
    </>
  );

  if (fullscreen) {
    return (
      <div className="barcode-full" onClick={() => setFullscreen(false)} role="button" aria-label="點一下關閉全螢幕">
        {barcodes}
      </div>
    );
  }

  return (
    <>
      <div className="barcodes" onClick={() => setFullscreen(true)} role="button" aria-label="點一下放大條碼">{barcodes}</div>
      <p className="muted small center-text">掃不到時請調亮螢幕；螢幕變暗時點一下畫面</p>

      <div className="card">
        <div className="row between">
          <div>
            <div className="muted small">{card.name}{card.archived ? '（已封存）' : ''}{members.length > 0 && ` · ${memberName(members, card.member_id)}加的`}</div>
            <div className="balance">{money(balance)} 元</div>
          </div>
          {!card.archived && <button type="button" className="btn btn-primary" onClick={() => setPanel('spend')}>扣款</button>}
        </div>
        <div className="row wrap" style={{ marginTop: 10 }}>
          <button type="button" className="btn" onClick={() => setPanel('rename')}>改名</button>
          <button type="button" className="btn" onClick={() => setPanel('adjust')}>校正餘額</button>
          <ArchiveButton name={card.name} id={card.id} archived={!!card.archived} />
          <button type="button" className="btn btn-danger" onClick={() => setPanel('delete')}>刪除</button>
        </div>
      </div>

      {panel === 'spend' && <SpendForm cardId={id} balance={balance} onDone={changed} onClose={() => setPanel(null)} />}
      {panel === 'adjust' && <AdjustForm cardId={id} balance={balance} onDone={changed} onClose={() => setPanel(null)} />}
      {panel === 'rename' && <RenameForm id={id} name={card.name} onDone={changed} onClose={() => setPanel(null)} />}
      {panel === 'delete' && <DeleteForm id={id} name={card.name} balance={balance} pendingCount={myPending.length} onClose={() => setPanel(null)} />}
      {editing && <EntryEditor entry={editing} onDone={changed} onClose={() => setEditing(null)} />}

      <h2>使用紀錄</h2>
      {entries.length === 0 && myPending.length === 0 && <p className="muted">還沒有紀錄</p>}
      <div className="tx-group">
        {myPending.map((p) => (
          <div key={p.input.client_id} className="tx-item">
            <div className="tx-main"><span>{p.input.note || '扣款'}<span className="badge">待上傳</span></span>
              <span className="muted small">{dateLabel(p.input.date)}{members.length > 0 && ` · ${memberName(members, p.input.member_id ?? null)}`}</span></div>
            <span className="tx-amount">{signed(p.input)}</span>
          </div>
        ))}
        {entries.map((e) => (
          <button key={e.id} type="button" className="tx-item tx-button" onClick={() => setEditing(e)}>
            <div className="tx-main"><span className="ellipsis">{e.note || (e.kind === 'spend' ? '扣款' : '校正')}</span>
              <span className="muted small">{dateLabel(e.date)}{members.length > 0 && e.kind === 'spend' && ` · ${memberName(members, e.member_id)}`}</span></div>
            <span className="tx-amount">{signed(e)}</span>
          </button>
        ))}
      </div>
    </>
  );
}

interface FormProps { cardId: number; balance: number; onDone: () => void; onClose: () => void }

function SpendForm({ cardId, balance, onDone, onClose }: FormProps) {
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayTaipei());
  const [note, setNote] = useState('');
  const [memberId, setMemberId] = useMemberChoice();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    const n = parseAmount(amount);
    if (!n) return setError('請輸入金額');
    if (n > balance) return setError(`餘額不足，目前剩 ${money(balance)} 元`);
    if (!isValidDate(date)) return setError('日期格式錯誤');
    const input: EntryInput = { kind: 'spend', amount: n, date, note, client_id: crypto.randomUUID(), member_id: memberId };
    setBusy(true);
    try {
      if (await submitSpend(cardId, input) === 'queued') showToast('已存在手機，連線後自動上傳');
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sheet" role="dialog" aria-label="扣款">
      <h2>扣款（剩 {money(balance)} 元）</h2>
      <label className="field"><span>金額</span><AmountInput value={amount} onChange={setAmount} autoFocus /></label>
      <MemberPicker label="誰用的" value={memberId} onChange={setMemberId} />
      <label className="field"><span>日期</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label className="field"><span>備註（選填）</span><input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></label>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void save()}>儲存</button>
        <button type="button" className="btn" onClick={onClose}>取消</button>
      </div>
    </div>
  );
}

function AdjustForm({ cardId, balance, onDone, onClose }: FormProps) {
  const [actual, setActual] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const n = parseAmount(actual);
    if (n === null) return setError('請輸入實際餘額');
    const diff = n - balance;
    if (diff === 0) return onClose();
    setError(await runOnline(async () => {
      await api(`/cards/${cardId}/entries`, { json: { kind: 'adjust', amount: diff, date: todayTaipei(), note: '校正餘額', client_id: null } });
      onDone();
    }));
  }

  return (
    <div className="sheet" role="dialog" aria-label="校正餘額">
      <h2>校正餘額</h2>
      <p className="muted small">App 目前算的是 {money(balance)} 元，請輸入收據上的實際餘額。</p>
      <label className="field"><span>實際餘額</span><AmountInput value={actual} onChange={setActual} autoFocus /></label>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={() => void save()}>儲存</button>
        <button type="button" className="btn" onClick={onClose}>取消</button>
      </div>
    </div>
  );
}

function RenameForm({ id, name, onDone, onClose }: { id: number; name: string; onDone: () => void; onClose: () => void }) {
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(await runOnline(async () => {
      await api(`/cards/${id}`, { method: 'PUT', json: { name: value, archived: false } });
      onDone();
    }));
  }

  return (
    <div className="sheet" role="dialog" aria-label="改名">
      <h2>改名</h2>
      <label className="field"><span>名稱</span><input value={value} maxLength={20} autoFocus onChange={(e) => setValue(e.target.value)} /></label>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={() => void save()}>儲存</button>
        <button type="button" className="btn" onClick={onClose}>取消</button>
      </div>
    </div>
  );
}

function ArchiveButton({ id, name, archived }: { id: number; name: string; archived: boolean }) {
  const [error, setError] = useState<string | null>(null);
  async function toggle() {
    setError(await runOnline(async () => {
      await api(`/cards/${id}`, { method: 'PUT', json: { name, archived: !archived } });
      notifyCardsChanged();
      if (!archived) navigate('/cards');
    }));
  }
  return (
    <>
      <button type="button" className="btn" onClick={() => void toggle()}>{archived ? '解除封存' : '封存'}</button>
      {error && <span className="error small">{error}</span>}
    </>
  );
}

function DeleteForm({ id, name, balance, pendingCount, onClose }: { id: number; name: string; balance: number; pendingCount: number; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    setError(await runOnline(async () => {
      await api(`/cards/${id}`, { method: 'DELETE' });
      await removeCachedCard(id);
      await dropPendingForCard(id);
      showToast(`已刪除「${name}」`);
      notifyCardsChanged();
      navigate('/cards');
    }));
    setBusy(false);
  }

  return (
    <div className="sheet" role="dialog" aria-label="刪除卡片">
      <h2>刪除「{name}」？</h2>
      <p className="muted small">卡片和所有使用紀錄都會刪除，無法復原。只是不想看到的話，可以改用「封存」。</p>
      {balance > 0 && <p className="error">這張卡還有 {money(balance)} 元。</p>}
      {pendingCount > 0 && <p className="error">還有 {pendingCount} 筆待上傳的扣款，也會一起捨棄。</p>}
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void remove()}>確定刪除</button>
        <button type="button" className="btn" onClick={onClose}>取消</button>
      </div>
    </div>
  );
}
