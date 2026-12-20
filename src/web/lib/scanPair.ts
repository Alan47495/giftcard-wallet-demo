import { fromZbarType, isValidFor } from '../../shared/barcode';
import type { Barcode } from '../../shared/types';

export interface Detection { text: string; format: string /* ZBar typeName，例如 'ZBAR_CODE128' */; y: number }
/** key 由兩條內容排序後組成，卡片上下顛倒時也相同。 */
export interface ScannedPair { top: Barcode; bottom: Barcode; key: string }

/**
 * 同一個畫面裡剛好兩條不同的有效一維條碼 → 依 y 座標排出上下；否則 null。
 * 兩條的 y 差距小於 minGap 時不配對（可能是兩張卡並排，或同一條被讀成兩種內容）。
 */
export function pairFromDetections(ds: Detection[], minGap = 0): ScannedPair | null {
  const found = new Map<string, Barcode & { y: number }>();
  for (const det of ds) {
    const format = fromZbarType(det.format);
    if (!format || !isValidFor(format, det.text) || found.has(det.text)) continue;
    found.set(det.text, { text: det.text, format, y: det.y });
  }
  if (found.size !== 2) return null;
  const [a, b] = [...found.values()].sort((x, y) => x.y - y.y);
  if (b.y - a.y < minGap) return null;
  const top = { text: a.text, format: a.format };
  const bottom = { text: b.text, format: b.format };
  return { top, bottom, key: [top.text, bottom.text].sort().join('|') };
}

/**
 * 一組條碼要連續兩個畫面都讀到才算（擋掉一閃而過的錯誤配對）；
 * 算過的那組停在鏡頭前不會重複計算，要等出現不同的一組。
 */
export class PairTracker {
  private last: string | null = null;
  private candidate: string | null = null;

  offer(p: ScannedPair | null): 'new' | 'same' | 'none' {
    if (!p) { this.candidate = null; return 'none'; } // 短暫對不到焦不清掉 last，避免同一張被重算
    if (p.key === this.last) return 'same';
    if (p.key !== this.candidate) { this.candidate = p.key; return 'none'; }
    this.last = p.key;
    this.candidate = null;
    return 'new';
  }

  /** 這組沒處理成功（例如斷線），讓它下次再出現時重新算。 */
  forget(key: string): void {
    if (this.last === key) this.last = null;
    if (this.candidate === key) this.candidate = null;
  }
}

