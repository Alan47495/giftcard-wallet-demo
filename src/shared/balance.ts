import type { Entry } from './types';

type Delta = Pick<Entry, 'kind' | 'amount'>;

/** 一筆紀錄對餘額的影響。 */
export const entryDelta = (e: Delta): number => (e.kind === 'spend' ? -e.amount : e.amount);

export function balanceOf(face: number, entries: Delta[]): number {
  return entries.reduce((sum, e) => sum + entryDelta(e), face);
}
