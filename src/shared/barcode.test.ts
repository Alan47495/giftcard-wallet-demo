import { describe, expect, it } from 'vitest';
import { fromZbarType, isValidFor, lastFour } from './barcode';

describe('fromZbarType', () => {
  it('對應到 JsBarcode 格式名稱', () => {
    expect(fromZbarType('ZBAR_CODE128')).toBe('CODE128');
    expect(fromZbarType('ZBAR_I25')).toBe('ITF');
    expect(fromZbarType('ZBAR_EAN13')).toBe('EAN13');
    expect(fromZbarType('ZBAR_CODABAR')).toBe('codabar');
  });
  it('不支援的格式回傳 null', () => {
    expect(fromZbarType('ZBAR_QRCODE')).toBeNull();
  });
});

describe('isValidFor', () => {
  it('EAN13 檢查碼', () => {
    expect(isValidFor('EAN13', '4710088412348')).toBe(true);
    expect(isValidFor('EAN13', '4710088412349')).toBe(false);
    expect(isValidFor('EAN13', '471008841234')).toBe(false);
  });
  it('EAN8 檢查碼', () => {
    expect(isValidFor('EAN8', '96385074')).toBe(true);
    expect(isValidFor('EAN8', '96385075')).toBe(false);
  });
  it('ITF 必須是偶數位數字', () => {
    expect(isValidFor('ITF', '1234')).toBe(true);
    expect(isValidFor('ITF', '123')).toBe(false);
  });
  it('CODE128 長度 1–80', () => {
    expect(isValidFor('CODE128', '')).toBe(false);
    expect(isValidFor('CODE128', 'A'.repeat(80))).toBe(true);
    expect(isValidFor('CODE128', 'A'.repeat(81))).toBe(false);
    expect(isValidFor('CODE128', '中文')).toBe(false);
  });
  it('CODE39 只接受大寫', () => {
    expect(isValidFor('CODE39', 'ABC-123')).toBe(true);
    expect(isValidFor('CODE39', 'abc')).toBe(false);
  });
  it('codabar', () => {
    expect(isValidFor('codabar', 'A1234B')).toBe(true);
    expect(isValidFor('codabar', '12-34')).toBe(true);
    expect(isValidFor('codabar', 'XYZ')).toBe(false);
  });
});

describe('lastFour', () => {
  it('取最後 4 碼', () => {
    expect(lastFour('1234567890')).toBe('7890');
    expect(lastFour('12')).toBe('12');
  });
});
