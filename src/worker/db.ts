import { balanceOf } from '../shared/balance';
import { money } from '../shared/format';
import type { Card, Entry } from '../shared/types';
import { HttpError } from './http';

/**
 * SQL 片段：綁定的使用者 id 存在才用，否則存 NULL。
 * 使用者被刪除後，手機上待上傳的扣款仍要能存進來，不能因此被拒絕。
 */
export const MEMBER_OR_NULL = '(SELECT id FROM members WHERE id = ?)';

/** 卡片欄位加上計算出的 balance。 */
export const CARD_SELECT = `
  SELECT c.*, c.face_value + COALESCE(SUM(CASE WHEN e.kind = 'spend' THEN -e.amount ELSE e.amount END), 0) AS balance
  FROM cards c LEFT JOIN entries e ON e.card_id = c.id`;

export async function getCard(db: D1Database, id: number): Promise<Card> {
  const card = await db.prepare(`${CARD_SELECT} WHERE c.id = ? GROUP BY c.id`).bind(id).first<Card>();
  if (!card) throw new HttpError(404, '找不到這張卡');
  return card;
}

export async function cardEntries(db: D1Database, cardId: number): Promise<Entry[]> {
  const { results } = await db.prepare('SELECT * FROM entries WHERE card_id = ? ORDER BY date DESC, id DESC')
    .bind(cardId).all<Entry>();
  return results;
}

/** 套用變更後的紀錄 entries 若讓餘額變負，回 400（訊息顯示變更前的餘額 current）。 */
export function assertNonNegative(face: number, entries: Pick<Entry, 'kind' | 'amount'>[], current: number): void {
  if (balanceOf(face, entries) < 0) throw new HttpError(400, `餘額不足，目前剩 ${money(current)} 元`);
}
