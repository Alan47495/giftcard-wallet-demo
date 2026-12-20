import JsBarcode from 'jsbarcode';
import { describe, expect, it } from 'vitest';
import { detectBarcodes, grayFromRGBA } from './detect';
import { pairFromDetections } from './scanPair';

interface Opts { streaks?: boolean }

/**
 * 模擬相機畫面：深色桌面上一張白卡，上下兩條 CODE128。
 * streaks：黑條印成網點，每 4 列有一列白紋、黑條只有灰色（實機截圖的樣子，zxing 讀不到）。
 */
function frame(width: number, height: number, codes: { text: string; top: number }[], { streaks = false }: Opts = {}) {
  const gray = new Uint8Array(width * height).fill(30);
  const card = { left: Math.round(width * 0.15), right: Math.round(width * 0.95) };
  for (let y = Math.round(height * 0.3); y < Math.round(height * 0.7); y++) gray.fill(205, y * width + card.left, y * width + card.right);
  for (const { text, top } of codes) {
    const obj: { encodings?: { data: string }[] } = {};
    JsBarcode(obj, text, { format: 'CODE128' });
    const bits = obj.encodings!.map((e) => e.data).join('');
    const unit = 4;
    const left = card.left + 60;
    for (let y = top; y < top + 70; y++) {
      const ink = streaks && y % 4 === 0 ? 190 : streaks ? 95 : 0;
      for (let i = 0; i < bits.length; i++) {
        if (bits[i] === '1') gray.fill(ink, y * width + left + i * unit, y * width + left + (i + 1) * unit);
      }
    }
  }
  return gray;
}

describe('detectBarcodes', () => {
  it('同一個畫面讀到上下兩條，並依位置配對', async () => {
    const g = frame(1080, 1920, [{ text: '1234567890123456', top: 880 }, { text: 'DEMOABCD', top: 1040 }]);
    const pair = pairFromDetections(await detectBarcodes(g, 1080, 1920));
    expect(pair?.top).toEqual({ text: '1234567890123456', format: 'CODE128' });
    expect(pair?.bottom).toEqual({ text: 'DEMOABCD', format: 'CODE128' });
  });
  it('網點印刷的白紋、灰色黑條、深色背景也讀得到（實機截圖的情況）', async () => {
    const g = frame(1080, 1920, [{ text: '1234567890123456', top: 880 }, { text: 'DEMOABCD', top: 1040 }], { streaks: true });
    const pair = pairFromDetections(await detectBarcodes(g, 1080, 1920));
    expect(pair?.key).toBe('1234567890123456|DEMOABCD');
  });
  it('只有一條時不配對', async () => {
    const g = frame(1080, 1920, [{ text: '1234567890123456', top: 900 }]);
    expect(pairFromDetections(await detectBarcodes(g, 1080, 1920))).toBeNull();
  });
  it('不讀 QR 等非一維條碼', async () => {
    const g = new Uint8Array(200 * 200).fill(255);
    expect(await detectBarcodes(g, 200, 200)).toEqual([]);
  });
});

describe('grayFromRGBA（相機畫面 → ZBar）', () => {
  it('從 canvas 的 RGBA 資料也能讀到兩條', async () => {
    const g = frame(1080, 1920, [{ text: '1234567890123456', top: 880 }, { text: 'DEMOABCD', top: 1040 }]);
    const rgba = new Uint8ClampedArray(g.length * 4);
    for (let i = 0; i < g.length; i++) rgba.set([g[i], g[i], g[i], 255], i * 4);
    const pair = pairFromDetections(await detectBarcodes(grayFromRGBA(rgba, 1080, 1920), 1080, 1920));
    expect(pair?.key).toBe('1234567890123456|DEMOABCD');
  });
});
