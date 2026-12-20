import { describe, expect, it } from 'vitest';
import { balanceOf, entryDelta } from './balance';

describe('balanceOf', () => {
  it('沒有紀錄時等於面額', () => {
    expect(balanceOf(500, [])).toBe(500);
  });
  it('扣款減少、負向校正減少', () => {
    expect(balanceOf(500, [{ kind: 'spend', amount: 120 }, { kind: 'adjust', amount: -30 }])).toBe(350);
  });
  it('正向校正加回', () => {
    expect(balanceOf(500, [{ kind: 'spend', amount: 200 }, { kind: 'adjust', amount: 50 }])).toBe(350);
  });
});

describe('entryDelta', () => {
  it('spend 為負、adjust 原值', () => {
    expect(entryDelta({ kind: 'spend', amount: 80 })).toBe(-80);
    expect(entryDelta({ kind: 'adjust', amount: -20 })).toBe(-20);
  });
});
