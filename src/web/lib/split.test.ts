import { describe, expect, it } from 'vitest';
import { allocate, autoPick } from './split';

const cards = [{ id: 1, balance: 500 }, { id: 2, balance: 120 }, { id: 3, balance: 0 }, { id: 4, balance: 300 }];

describe('autoPick', () => {
  it('從餘額最少的卡開始挑，湊夠就停', () => {
    expect(autoPick(cards, 400)).toEqual([2, 4]);
  });
  it('一張就夠時只挑一張', () => {
    expect(autoPick(cards, 100)).toEqual([2]);
  });
  it('餘額不夠就全挑（不含 0 元的卡）', () => {
    expect(autoPick(cards, 5000)).toEqual([2, 4, 1]);
  });
});

describe('allocate', () => {
  it('每張扣到見底，最後一張扣剩下的', () => {
    expect(allocate(cards, 600)).toEqual([{ id: 2, amount: 120 }, { id: 4, amount: 300 }, { id: 1, amount: 180 }]);
  });
  it('用不到的卡不列出', () => {
    expect(allocate(cards, 100)).toEqual([{ id: 2, amount: 100 }]);
  });
  it('餘額不夠時全部扣完', () => {
    expect(allocate(cards, 5000)).toEqual([{ id: 2, amount: 120 }, { id: 4, amount: 300 }, { id: 1, amount: 500 }]);
  });
});

describe('指定使用者時優先用他加的卡', () => {
  // 1、4 是使用者 7 加的；2 是別人的；3 未指定
  const mixed = [
    { id: 1, balance: 500, member_id: 7 }, { id: 2, balance: 120, member_id: 8 },
    { id: 3, balance: 80, member_id: null }, { id: 4, balance: 300, member_id: 7 },
  ];
  it('自己的卡夠用就只用自己的，從餘額少的開始', () => {
    expect(autoPick(mixed, 600, 7)).toEqual([4, 1]);
    expect(allocate(mixed, 600, 7)).toEqual([{ id: 4, amount: 300 }, { id: 1, amount: 300 }]);
  });
  it('自己的不夠，再用其他卡（餘額少的先）', () => {
    expect(autoPick(mixed, 900, 7)).toEqual([4, 1, 3, 2]);
    expect(allocate(mixed, 850, 7)).toEqual([
      { id: 4, amount: 300 }, { id: 1, amount: 500 }, { id: 3, amount: 50 },
    ]);
  });
  it('未指定使用者時照原本只看餘額', () => {
    expect(autoPick(mixed, 200, null)).toEqual([3, 2]);
  });
});
