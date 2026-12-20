import type { BarcodeFormat } from './types';

/** ZBar 的符號類型名稱 → JsBarcode 格式。 */
const FROM_ZBAR: Record<string, BarcodeFormat> = {
  ZBAR_CODE128: 'CODE128', ZBAR_CODE39: 'CODE39', ZBAR_CODE93: 'CODE93', ZBAR_I25: 'ITF',
  ZBAR_EAN13: 'EAN13', ZBAR_EAN8: 'EAN8', ZBAR_CODABAR: 'codabar',
};

export const BARCODE_FORMATS = Object.values(FROM_ZBAR);

/** ZBar 的 typeName（例如 'ZBAR_CODE128'）→ JsBarcode 格式；不支援的回傳 null。 */
export function fromZbarType(name: string): BarcodeFormat | null {
  return FROM_ZBAR[name] ?? null;
}

export const isBarcodeFormat = (f: unknown): f is BarcodeFormat => BARCODE_FORMATS.includes(f as BarcodeFormat);

/** GS1 檢查碼（EAN13／EAN8）：由右往左，倒數第二位起權重 3、1 交替。 */
function gs1CheckOk(digits: string): boolean {
  let sum = 0;
  for (let i = digits.length - 2, w = 3; i >= 0; i--, w = 4 - w) sum += Number(digits[i]) * w;
  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1]);
}

const CODE39_RE = /^[0-9A-Z\-. $/+%]+$/;

export function isValidFor(format: BarcodeFormat, text: string): boolean {
  switch (format) {
    case 'CODE128': return /^[\x20-\x7e]{1,80}$/.test(text);
    case 'CODE39':
    case 'CODE93': return text.length <= 80 && CODE39_RE.test(text);
    case 'ITF': return /^(\d\d){1,40}$/.test(text);
    case 'EAN13': return /^\d{13}$/.test(text) && gs1CheckOk(text);
    case 'EAN8': return /^\d{8}$/.test(text) && gs1CheckOk(text);
    case 'codabar': return text.length <= 80 && /^[A-D]?[0-9\-$:/.+]+[A-D]?$/.test(text);
  }
}

export const lastFour = (text: string) => text.slice(-4);
