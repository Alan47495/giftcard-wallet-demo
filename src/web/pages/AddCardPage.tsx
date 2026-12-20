import { useState } from 'react';
import { isValidFor, lastFour } from '../../shared/barcode';
import type { Barcode, Card } from '../../shared/types';
import { AmountInput, parseAmount } from '../components/AmountInput';
import { BarcodeScanner } from '../components/BarcodeScanner';
import { MemberPicker } from '../components/MemberPicker';
import { api, ApiError, NetworkError } from '../lib/api';
import { notifyCardsChanged } from '../lib/cards';
import { useMemberChoice } from '../lib/me';
import { navigate } from '../lib/route';
import type { ScannedPair } from '../lib/scanPair';

type Mode = 'scan' | 'manual' | 'form';

export function AddCardPage() {
  const [mode, setMode] = useState<Mode>('scan');
  const [pair, setPair] = useState<{ top: Barcode; bottom: Barcode } | null>(null);
  const [manual1, setManual1] = useState('');
  const [manual2, setManual2] = useState('');
  const [face, setFace] = useState('');
  const [current, setCurrent] = useState('');
  const [name, setName] = useState('');
  const [memberId, setMemberId] = useMemberChoice();
  const [error, setError] = useState<string | null>(null);
  const [dupId, setDupId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const onPair = (p: ScannedPair) => { setPair(p); setMode('form'); };

  function useManual() {
    const top: Barcode = { text: manual1.trim(), format: 'CODE128' };
    const bottom: Barcode = { text: manual2.trim(), format: 'CODE128' };
    if (!isValidFor('CODE128', top.text) || !isValidFor('CODE128', bottom.text)) return setError('條碼號碼格式錯誤');
    if (top.text === bottom.text) return setError('兩條條碼不能相同');
    setError(null);
    setPair({ top, bottom });
    setMode('form');
  }

  async function save() {
    if (!pair) return;
    const faceValue = parseAmount(face);
    if (!faceValue) return setError('請輸入面額');
    const initial = parseAmount(current);
    if (initial !== null && initial > faceValue) return setError('目前餘額需介於 0 和面額之間');
    setBusy(true);
    setError(null);
    setDupId(null);
    try {
      const card = await api<Card>('/cards', { json: {
        name, barcode1: pair.top.text, barcode1_format: pair.top.format, barcode2: pair.bottom.text, barcode2_format: pair.bottom.format,
        face_value: faceValue, initial_balance: initial, member_id: memberId,
      } });
      notifyCardsChanged();
      navigate(`/card/${card.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setDupId((e.data as { id: number }).id);
      setError(e instanceof NetworkError ? '需要網路連線才能加卡' : e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="row between">
        <h2>加一張卡</h2>
        <a href="#/batch" className="btn">批次掃描</a>
      </div>

      {mode === 'scan' && (
        <>
          <BarcodeScanner onPair={onPair} hint="卡片橫放，兩條條碼都要在框內" />
          <button type="button" className="btn block" onClick={() => setMode('manual')}>手動輸入</button>
        </>
      )}

      {mode === 'manual' && (
        <div className="card">
          <label className="field"><span>上面那條的號碼</span><input value={manual1} onChange={(e) => setManual1(e.target.value)} /></label>
          <label className="field"><span>下面那條的號碼</span><input value={manual2} onChange={(e) => setManual2(e.target.value)} /></label>
          {error && <p className="error">{error}</p>}
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={useManual}>下一步</button>
            <button type="button" className="btn" onClick={() => { setError(null); setMode('scan'); }}>改用相機</button>
          </div>
        </div>
      )}

      {mode === 'form' && pair && (
        <div className="card">
          <p className="mono">上：{pair.top.text}<br />下：{pair.bottom.text}</p>
          <button type="button" className="btn" onClick={() => { setPair(null); setError(null); setDupId(null); setMode('scan'); }}>重掃</button>
          <label className="field"><span>面額</span><AmountInput value={face} onChange={setFace} autoFocus /></label>
          <label className="field"><span>目前餘額（選填）</span><AmountInput value={current} onChange={setCurrent} placeholder="不填等於面額" /></label>
          <label className="field"><span>名稱（選填）</span>
            <input value={name} maxLength={20} placeholder={`禮品卡 ${lastFour(pair.top.text)}`} onChange={(e) => setName(e.target.value)} /></label>
          <MemberPicker label="誰加的" value={memberId} onChange={setMemberId} />
          {error && <p className="error">{error}</p>}
          {dupId && <a href={`#/card/${dupId}`} className="btn">前往該卡</a>}
          <button type="button" className="btn btn-primary block" disabled={busy} onClick={() => void save()}>{busy ? '儲存中…' : '儲存'}</button>
        </div>
      )}
    </>
  );
}
