import { describe, expect, it } from 'vitest';
import { pairFromDetections, PairTracker, type Detection, type ScannedPair } from './scanPair';

const d = (text: string, y: number, format = 'ZBAR_CODE128'): Detection => ({ text, format, y });

describe('pairFromDetections', () => {
  it('兩條太靠近（同一列或同一條被讀成兩種內容）不配對', () => {
    expect(pairFromDetections([d('A1', 100), d('B2', 120)], 50)).toBeNull();
    expect(pairFromDetections([d('A1', 100), d('B2', 160)], 50)).not.toBeNull();
  });
  it('卡片上下顛倒時 key 不變（避免重複加卡）', () => {
    const a = pairFromDetections([d('TOP00001', 100), d('BOTTOM01', 300)])!;
    const b = pairFromDetections([d('BOTTOM01', 100), d('TOP00001', 300)])!;
    expect(b.key).toBe(a.key);
  });
  it('依 y 座標決定上下，不看偵測順序', () => {
    const p = pairFromDetections([d('BOTTOM01', 300), d('TOP00001', 100)]);
    expect(p).toEqual({
      top: { text: 'TOP00001', format: 'CODE128' },
      bottom: { text: 'BOTTOM01', format: 'CODE128' },
      key: 'BOTTOM01|TOP00001',
    });
  });
  it('同一條被偵測兩次只算一條', () => {
    expect(pairFromDetections([d('AAAA1111', 100), d('AAAA1111', 102)])).toBeNull();
  });
  it('超過兩條（可能是兩張卡）不配對', () => {
    expect(pairFromDetections([d('A1', 100), d('B2', 200), d('C3', 300)])).toBeNull();
  });
  it('不支援的格式不算', () => {
    expect(pairFromDetections([d('A1', 100), d('https://x', 200, 'ZBAR_QRCODE')])).toBeNull();
  });
  it('內容不符合格式不算', () => {
    expect(pairFromDetections([d('A1', 100), d('4710088412349', 200, 'ZBAR_EAN13')])).toBeNull();
    expect(pairFromDetections([d('A1', 100), d('4710088412348', 200, 'ZBAR_EAN13')])).not.toBeNull();
  });
  it('少於兩條回傳 null', () => {
    expect(pairFromDetections([])).toBeNull();
    expect(pairFromDetections([d('A1', 100)])).toBeNull();
  });
});

describe('PairTracker', () => {
  const A = pairFromDetections([d('A1', 1), d('A2', 2)]) as ScannedPair;
  const B = pairFromDetections([d('B1', 1), d('B2', 2)]) as ScannedPair;

  it('連續兩個畫面都讀到同一組才算（擋掉一閃而過的錯誤配對）', () => {
    const t = new PairTracker();
    expect([t.offer(A), t.offer(A)]).toEqual(['none', 'new']);
    const u = new PairTracker();
    expect([u.offer(A), u.offer(B), u.offer(A)]).toEqual(['none', 'none', 'none']);
  });
  it('同一組停在鏡頭前只算一次；短暫對不到焦不會重算', () => {
    const t = new PairTracker();
    expect([t.offer(A), t.offer(A), t.offer(A), t.offer(null), t.offer(A), t.offer(A)]).toEqual(['none', 'new', 'same', 'none', 'same', 'same']);
  });
  it('換成另一組才是新的', () => {
    const t = new PairTracker();
    t.offer(A); t.offer(A);
    expect([t.offer(B), t.offer(B)]).toEqual(['none', 'new']);
    expect([t.offer(A), t.offer(A)]).toEqual(['none', 'new']);
  });
  it('forget 之後同一組可以再算一次', () => {
    const t = new PairTracker();
    t.offer(A); t.offer(A);
    t.forget(A.key);
    expect([t.offer(A), t.offer(A)]).toEqual(['none', 'new']);
  });
  it('forget 不是最後一組時不影響', () => {
    const t = new PairTracker();
    t.offer(A); t.offer(A);
    t.forget(B.key);
    expect(t.offer(A)).toBe('same');
  });
});
