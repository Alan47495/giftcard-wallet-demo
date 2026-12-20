import { useState } from 'react';

/** 統計的期間。from／to 為 null 代表不限。 */
export type Period = 'month' | 'last-month' | 'year' | 'all';
export interface Range { from: string | null; to: string | null }

export const PERIODS: { id: Period; label: string }[] = [
  { id: 'month', label: '本月' },
  { id: 'last-month', label: '上月' },
  { id: 'year', label: '今年' },
  { id: 'all', label: '全部' },
];

let lastPeriod: Period = 'month';

/** 統計頁和個人頁共用的期間：點進某個人、再返回時不會跳回本月。 */
export function useSharedPeriod() {
  const [period, setPeriod] = useState(lastPeriod);
  const set = (p: Period) => { lastPeriod = p; setPeriod(p); };
  return [period, set] as const;
}

const pad = (n: number) => String(n).padStart(2, '0');
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m：1–12

/** today 是台北日期 YYYY-MM-DD。 */
export function periodRange(p: Period, today: string): Range {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const month = (yy: number, mm: number): Range => ({ from: `${yy}-${pad(mm)}-01`, to: `${yy}-${pad(mm)}-${pad(lastDay(yy, mm))}` });
  switch (p) {
    case 'month': return month(y, m);
    case 'last-month': return m === 1 ? month(y - 1, 12) : month(y, m - 1);
    case 'year': return { from: `${y}-01-01`, to: `${y}-12-31` };
    case 'all': return { from: null, to: null };
  }
}
