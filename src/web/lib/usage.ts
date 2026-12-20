export interface Usage {
  /** 花費佔儲值的百分比（無條件進位）；沒有儲值時為 null。 */
  percent: number | null;
  /** 長條的寬度（0–100）。 */
  width: number;
  /** 花費超過儲值。 */
  over: boolean;
}

/** 先乘再除，整除時不會有浮點誤差（例如 7 / 100 * 100 會變成 7.000000000000001）。 */
export function usage(spent: number, stored: number): Usage {
  if (stored <= 0) return { percent: null, width: spent > 0 ? 100 : 0, over: spent > 0 };
  const percent = Math.ceil((spent * 100) / stored);
  return { percent, width: Math.min(percent, 100), over: percent > 100 };
}
