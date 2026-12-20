import { useRef, useState } from 'react';
import { lastFour } from '../../shared/barcode';
import { todayTaipei } from '../../shared/dates';
import { money } from '../../shared/format';
import type { Card } from '../../shared/types';
import { AmountInput, parseAmount } from '../components/AmountInput';
import { BarcodeScanner } from '../components/BarcodeScanner';
import { Flash, useFlash } from '../components/Flash';
import { MemberPicker } from '../components/MemberPicker';
import { api } from '../lib/api';
import { initialBalanceInput, saveScanned } from '../lib/batch';
import { notifyCardsChanged } from '../lib/cards';
import { useMemberChoice } from '../lib/me';
import { runOnline } from '../lib/online';
import { navigate } from '../lib/route';
import { PairTracker, type ScannedPair } from '../lib/scanPair';

type Phase = 'setup' | 'scan' | 'review';

export function BatchAddPage() {
  const [phase, setPhase] = useState<Phase>('setup');
  const [face, setFace] = useState('');
  const [memberId, setMemberId] = useMemberChoice();
  const [added, setAdded] = useState<Card[]>([]);
  const [balances, setBalances] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [message, flash] = useFlash();
  const tracker = useRef(new PairTracker()).current;
  const seen = useRef(new Set<string>()).current;
  const uncertain = useRef(new Set<string>()).current;
  const busy = useRef(false);
  const faceValue = parseAmount(face) ?? 0;

  async function onPair(p: ScannedPair) {
    if (seen.has(p.key)) return;
    if (busy.current) return tracker.forget(p.key); // 上一張還在存，這張等下一個畫面再算
    busy.current = true;
    try {
      const r = await saveScanned(p, faceValue, uncertain, memberId);
      if (r.status === 'added') {
        seen.add(p.key);
        setAdded((list) => [...list, r.card]);
        flash('掃描成功');
      } else if (r.status === 'duplicate') {
        seen.add(p.key);
        flash('這張已經加過');
      } else {
        tracker.forget(p.key);
        flash(r.status === 'network' ? '無法連線，請再掃一次' : r.message);
      }
    } finally {
      busy.current = false;
    }
  }

  function finish() {
    notifyCardsChanged();
    if (added.length === 0) return navigate('/cards');
    setBalances(Object.fromEntries(added.map((c) => [c.id, String(c.face_value)])));
    setPhase('review');
  }

  async function saveBalances() {
    for (const c of added) {
      const v = parseAmount(balances[c.id] ?? '');
      if (v === null || v > c.face_value) return setError(`末4碼 ${lastFour(c.barcode1)}：目前餘額需介於 0 和面額之間`);
    }
    const err = await runOnline(async () => {
      for (const c of added) {
        const input = initialBalanceInput(c, Number(balances[c.id]), todayTaipei());
        if (input) await api(`/cards/${c.id}/entries`, { json: input });
      }
      notifyCardsChanged();
      navigate('/cards');
    });
    setError(err);
  }

  if (phase === 'setup') {
    return (
      <div className="card">
        <h2>批次加卡</h2>
        <p className="muted small">先填這批卡的面額，接著一張一張對著相機掃，不用按任何東西。有用過的卡，掃完再改餘額。</p>
        <label className="field"><span>面額</span><AmountInput value={face} onChange={setFace} autoFocus /></label>
        <MemberPicker label="誰加的" value={memberId} onChange={setMemberId} />
        <button type="button" className="btn btn-primary block" disabled={!faceValue} onClick={() => setPhase('scan')}>開始掃描</button>
      </div>
    );
  }

  if (phase === 'scan') {
    return (
      <>
        <BarcodeScanner onPair={(p) => void onPair(p)} hint="卡片橫放，兩條條碼都要在框內" tracker={tracker} />
        <Flash message={message} />
        <p className="center-text">已加 <strong>{added.length}</strong> 張（每張 {money(faceValue)} 元）</p>
        <button type="button" className="btn btn-primary block" onClick={finish}>完成</button>
      </>
    );
  }

  const total = added.reduce((sum, c) => sum + (parseAmount(balances[c.id] ?? '') ?? 0), 0);
  return (
    <div className="card">
      <h2>這次加了 {added.length} 張，共 {money(total)} 元</h2>
      <p className="muted small">有用過的卡，把目前餘額改成實際的數字；沒用過的不用動。</p>
      {added.map((c) => (
        <div key={c.id} className="batch-row">
          <span className="mono" style={{ flex: 1 }}>末4碼 {lastFour(c.barcode1)}</span>
          <AmountInput value={balances[c.id] ?? ''} onChange={(v) => setBalances((b) => ({ ...b, [c.id]: v }))} />
          <span>元</span>
        </div>
      ))}
      {error && <p className="error">{error}</p>}
      <button type="button" className="btn btn-primary block" onClick={() => void saveBalances()}>儲存</button>
    </div>
  );
}
