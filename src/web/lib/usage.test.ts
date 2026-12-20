import { describe, expect, it } from 'vitest';
import { usage } from './usage';

describe('usage', () => {
  it('花費佔儲值的百分比', () => {
    expect(usage(250, 1000)).toEqual({ percent: 25, width: 25, over: false });
    expect(usage(7, 100)).toEqual({ percent: 7, width: 7, over: false });
  });
  it('剛好 100% 不算超過', () => {
    expect(usage(500, 500)).toEqual({ percent: 100, width: 100, over: false });
  });
  it('超過 100% 長條停在滿格，標記超過；只超過一點點也不會顯示成 100', () => {
    expect(usage(1200, 1000)).toEqual({ percent: 120, width: 100, over: true });
    expect(usage(1001, 1000)).toEqual({ percent: 101, width: 100, over: true });
  });
  it('沒有儲值：有花費算超過，沒花費是空的', () => {
    expect(usage(300, 0)).toEqual({ percent: null, width: 100, over: true });
    expect(usage(0, 0)).toEqual({ percent: null, width: 0, over: false });
  });
});
