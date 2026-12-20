import { scanGrayBuffer, ZBarConfigType, ZBarScanner, ZBarSymbolType } from '@undecaf/zbar-wasm';
import type { Detection } from './scanPair';

// 用 ZBar 而不是 zxing：7-11 卡上的條碼是網點印刷，黑條裡有白紋，zxing 的 JS 版在實機畫面讀不到；
// ZBar 一次掃整張畫面，回傳所有條碼及位置。
const SYMBOLS = [
  ZBarSymbolType.ZBAR_CODE128, ZBarSymbolType.ZBAR_CODE39, ZBarSymbolType.ZBAR_CODE93, ZBarSymbolType.ZBAR_I25,
  ZBarSymbolType.ZBAR_EAN13, ZBarSymbolType.ZBAR_EAN8, ZBarSymbolType.ZBAR_CODABAR,
];

let scanner: Promise<ZBarScanner> | null = null;

/** 只開啟一維條碼（不讀 QR 等），避免誤判。 */
function getScanner(): Promise<ZBarScanner> {
  scanner ??= ZBarScanner.create().then((s) => {
    s.setConfig(ZBarSymbolType.ZBAR_NONE, ZBarConfigType.ZBAR_CFG_ENABLE, 0);
    for (const sym of SYMBOLS) s.setConfig(sym, ZBarConfigType.ZBAR_CFG_ENABLE, 1);
    return s;
  });
  return scanner;
}

/** 掃整張灰階畫面，回傳每條條碼的內容、ZBar 類型與在畫面中的 y 座標。 */
export async function detectBarcodes(gray: Uint8Array, width: number, height: number): Promise<Detection[]> {
  // scanGrayBuffer 會接手 buffer，傳一份副本
  const symbols = await scanGrayBuffer(gray.slice().buffer, width, height, await getScanner());
  return symbols.map((s) => ({
    text: s.decode(),
    format: s.typeName,
    y: s.points.length ? s.points.reduce((sum, p) => sum + p.y, 0) / s.points.length : 0,
  }));
}

/** canvas 的 RGBA → 灰階。 */
export function grayFromRGBA(rgba: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const gray = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
    gray[i] = (306 * rgba[j] + 601 * rgba[j + 1] + 117 * rgba[j + 2] + 0x200) >> 10;
  }
  return gray;
}
