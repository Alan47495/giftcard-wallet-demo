import { useState } from 'react';
import { lastFour } from '../../shared/barcode';
import { todayTaipei } from '../../shared/dates';
import { money } from '../../shared/format';
import type { Card } from '../../shared/types';
import { AmountInput, parseAmount } from '../components/AmountInput';
import { BarcodeView } from '../components/BarcodeView';
import { MemberPicker } from '../components/MemberPicker';
import { notifyCardsChanged, useCards } from '../lib/cards';
import { memberName, useMemberChoice } from '../lib/me';
import { localBalance, submitSpend } from '../lib/queue';
import { navigate } from '../lib/route';
import { allocate, autoPick, paymentOrder, type Split } from '../lib/split';
import { showToast } from '../lib/toast';
import { useWakeLock } from '../lib/wakeLock';

type Step = 'pick' | 'show' | 'confirm';
interface Usable { card: Card; id: number; member_id: number | null; balance: number }

/** 一筆消費用多張卡付：選卡 → 依序顯示條碼給店員掃 → 確認每張扣多少後一次存好。 */
export function CheckoutPage() {
  const { cards, members, pending } = useCards();
  const [memberId, setMemberId] = useMemberChoice();
  const usable: Usable[] = paymentOrder(cards
    .filter((c) => !c.archived)
    .map((card) => ({ card, id: card.id, member_id: card.member_id, balance: localBalance(card, pending) }))
    .filter((u) => u.balance > 0), memberId);
  const [total, setTotal] = useState('');
  const [picked, setPicked] = useState<number[] | null>(null); // null：自動挑卡
  const [step, setStep] = useState<Step>('pick');
  const [index, setIndex] = useState(0);
  const [splits, setSplits] = useState<Split[]>([]);
  useWakeLock(step === 'show');

  const amount = parseAmount(total) ?? 0;
  const chosen = picked ?? autoPick(usable, amount, memberId);
  const plan = allocate(usable.filter((x) => chosen.includes(x.id)), amount, memberId);
  const covered = plan.reduce((s, x) => s + x.amount, 0);
  const find = (id: number) => usable.find((u) => u.card.id === id);

  const toggle = (id: number) =>
    setPicked(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);

  if (step === 'show') {
    const split = splits[index];
    const u = find(split.id);
    if (!u) return <p className="muted">找不到這張卡。<a href="#/cards">回卡片清單</a></p>;
    const last = index === splits.length - 1;
    return (
      <>
        <div className="row between">
          <strong>第 {index + 1}/{splits.length} 張 · {u.card.name}</strong>
          <span className="muted small">末4碼 {lastFour(u.card.barcode1)}</span>
        </div>
        <div className="barcodes" style={{ marginTop: 8 }}>
          <BarcodeView barcode={{ text: u.card.barcode1, format: u.card.barcode1_format }} />
          <BarcodeView barcode={{ text: u.card.barcode2, format: u.card.barcode2_format }} />
        </div>
        <p className="center-text">這張扣 <strong>{money(split.amount)}</strong> 元，扣完剩 {money(u.balance - split.amount)} 元</p>
        <p className="muted small center-text">掃不到時請調亮螢幕</p>
        <div className="row">
          <button type="button" className="btn" onClick={() => (index === 0 ? setStep('pick') : setIndex(index - 1))}>
            {index === 0 ? '返回' : '上一張'}
          </button>
          <button type="button" className="btn btn-primary" style={{ flex: 1 }}
            onClick={() => (last ? setStep('confirm') : setIndex(index + 1))}>
            {last ? '店員都掃完了' : '下一張'}
          </button>
        </div>
      </>
    );
  }

  if (step === 'confirm') {
    return <ConfirmStep total={amount} splits={splits} find={find} memberId={memberId} onBack={() => { setIndex(splits.length - 1); setStep('show'); }} />;
  }

  return (
    <>
      <h2>多張結帳</h2>
      <label className="field"><span>這次要付多少</span><AmountInput value={total} onChange={setTotal} autoFocus /></label>
      <MemberPicker label="誰用的" value={memberId} onChange={(id) => { setMemberId(id); setPicked(null); }} />
      {amount > 0 && covered < amount && <p className="error">勾選的卡還差 {money(amount - covered)} 元</p>}
      <button type="button" className="btn btn-primary block" disabled={amount <= 0 || covered < amount}
        onClick={() => { setSplits(plan); setIndex(0); setStep('show'); }}>
        開始結帳（{plan.length} 張）
      </button>
      <p className="muted small">
        {memberId !== null ? `先用${memberName(members, memberId)}加的卡，不夠再用其他卡；` : ''}已幫你從餘額最少的卡開始挑，也可以自己勾選。
      </p>
      <div className="tx-group">
        {usable.map((u) => {
          const on = chosen.includes(u.card.id);
          const use = plan.find((x) => x.id === u.card.id)?.amount ?? 0;
          return (
            <label key={u.card.id} className="tx-item">
              <input type="checkbox" checked={on} onChange={() => toggle(u.card.id)} />
              <div className="tx-main">
                <span className="ellipsis">{u.card.name}</span>
                <span className="muted small">剩 {money(u.balance)} 元{members.length > 0 && ` · ${memberName(members, u.member_id)}加的`}</span>
              </div>
              <span className="tx-amount">{on && use > 0 ? `-${money(use)}` : ''}</span>
            </label>
          );
        })}
      </div>
      {picked && <button type="button" className="btn-ghost" onClick={() => setPicked(null)}>改回自動挑卡</button>}
    </>
  );
}

interface ConfirmProps {
  total: number; splits: Split[]; find: (id: number) => Usable | undefined; memberId: number | null; onBack: () => void;
}

/** 店員實際扣的金額可能不同，存檔前可以逐張修改。 */
function ConfirmStep({ total, splits, find, memberId: initialMember, onBack }: ConfirmProps) {
  const [values, setValues] = useState(() => splits.map((s) => String(s.amount)));
  const [memberId, setMemberId] = useMemberChoice(initialMember);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // 固定每張的 client_id 並記住存好的，中途失敗再按儲存時不會重複扣
  const [ids] = useState(() => splits.map(() => crypto.randomUUID()));
  const [done, setDone] = useState<Set<number>>(new Set());
  const amounts = values.map((v) => parseAmount(v) ?? 0);
  const sum = amounts.reduce((a, b) => a + b, 0);

  async function save() {
    for (const [i, s] of splits.entries()) {
      const u = find(s.id);
      if (u && !done.has(i) && amounts[i] > u.balance) return setError(`「${u.card.name}」餘額不足，只剩 ${money(u.balance)} 元`);
    }
    setBusy(true);
    setError(null);
    const date = todayTaipei();
    const note = `多張結帳 ${money(sum)} 元`;
    let queued = false;
    const saved = new Set(done);
    for (const [i, s] of splits.entries()) {
      if (amounts[i] <= 0 || saved.has(i)) continue;
      try {
        const r = await submitSpend(s.id, { kind: 'spend', amount: amounts[i], date, note, client_id: ids[i], member_id: memberId });
        queued ||= r === 'queued';
        saved.add(i);
      } catch (e) {
        setDone(saved);
        setBusy(false);
        notifyCardsChanged();
        return setError(`「${find(s.id)?.card.name}」沒有存到：${e instanceof Error ? e.message : String(e)}。打勾的卡已經扣好了，改好金額再按一次儲存。`);
      }
    }
    showToast(queued ? '已存在手機，連線後自動上傳' : `已扣款 ${money(sum)} 元`);
    notifyCardsChanged();
    navigate('/cards');
  }

  return (
    <>
      <h2>確認扣款</h2>
      <p className="muted small">照收據上每張卡實際扣的金額修改，沒用到的填 0。</p>
      <div className="tx-group">
        {splits.map((s, i) => {
          const u = find(s.id);
          return (
            <label key={s.id} className="tx-item">
              <div className="tx-main">
                <span className="ellipsis">{done.has(i) && '✓ '}{u?.card.name}</span>
                <span className="muted small">{done.has(i) ? '已扣好' : `剩 ${money(u?.balance ?? 0)} 元`}</span>
              </div>
              <div style={{ width: 110 }}>
                {done.has(i)
                  ? <span className="tx-amount">-{money(amounts[i])}</span>
                  : <AmountInput value={values[i]} onChange={(v) => setValues(values.map((x, j) => (j === i ? v : x)))} />}
              </div>
            </label>
          );
        })}
      </div>
      <MemberPicker label="誰用的" value={memberId} onChange={setMemberId} />
      <p className="center-text">合計 <strong>{money(sum)}</strong> 元{sum !== total && <span className="muted small">（原本要付 {money(total)} 元）</span>}</p>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="button" className="btn" disabled={busy || done.size > 0} onClick={onBack}>返回</button>
        <button type="button" className="btn btn-primary" style={{ flex: 1 }} disabled={busy || sum <= 0} onClick={() => void save()}>儲存</button>
      </div>
    </>
  );
}
