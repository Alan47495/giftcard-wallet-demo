/** 多張卡付一筆消費：每張卡的可用餘額與分到的金額。 */
export interface Usable { id: number; balance: number; member_id?: number | null }
export interface Split { id: number; amount: number }

/**
 * 付款順序：指定使用者自己加的卡優先，其次餘額由少到多。
 * 這樣先用自己的卡，用完的卡最多，剩下的零頭集中在最後一張。
 */
export function paymentOrder<T extends Usable>(list: T[], memberId: number | null = null): T[] {
  const own = (x: T) => (memberId !== null && x.member_id === memberId ? 0 : 1);
  return [...list].sort((a, b) => own(a) - own(b) || a.balance - b.balance || a.id - b.id);
}

/** 依付款順序挑卡，湊到 total 為止；餘額不夠就全挑。 */
export function autoPick(cards: Usable[], total: number, memberId: number | null = null): number[] {
  const ids: number[] = [];
  let sum = 0;
  for (const c of paymentOrder(cards.filter((x) => x.balance > 0), memberId)) {
    if (sum >= total) break;
    ids.push(c.id);
    sum += c.balance;
  }
  return ids;
}

/** 依付款順序，每張扣到見底，最後一張扣剩下的（店員掃卡時的扣法）。用不到的卡不列出。 */
export function allocate(cards: Usable[], total: number, memberId: number | null = null): Split[] {
  const out: Split[] = [];
  let left = total;
  for (const c of paymentOrder(cards, memberId)) {
    if (left <= 0) break;
    const amount = Math.min(c.balance, left);
    if (amount > 0) out.push({ id: c.id, amount });
    left -= amount;
  }
  return out;
}
