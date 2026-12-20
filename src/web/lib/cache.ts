import { del, get, set } from 'idb-keyval';
import type { Card, Entry, Member } from '../../shared/types';

// 卡片與紀錄的本機快取：沒有網路或登入過期時，結帳畫面仍能顯示條碼。
const CARDS = 'cards';
const MEMBERS = 'members';
const entriesKey = (cardId: number) => `entries:${cardId}`;

export async function getCachedCards(): Promise<Card[]> {
  try { return (await get<Card[]>(CARDS)) ?? []; } catch { return []; }
}

export async function setCachedCards(cards: Card[]): Promise<void> {
  try { await set(CARDS, cards); } catch { /* 儲存失敗不影響使用 */ }
}

export async function getCachedMembers(): Promise<Member[]> {
  try { return (await get<Member[]>(MEMBERS)) ?? []; } catch { return []; }
}

export async function setCachedMembers(members: Member[]): Promise<void> {
  try { await set(MEMBERS, members); } catch { /* 儲存失敗不影響使用 */ }
}

/** 補送成功的扣款先反映在快取餘額上，不必等重新抓清單。 */
export async function adjustCachedBalance(cardId: number, delta: number): Promise<void> {
  const cards = await getCachedCards();
  await setCachedCards(cards.map((c) => (c.id === cardId ? { ...c, balance: c.balance + delta } : c)));
}

export async function getCachedEntries(cardId: number): Promise<Entry[]> {
  try { return (await get<Entry[]>(entriesKey(cardId))) ?? []; } catch { return []; }
}

export async function setCachedEntries(cardId: number, list: Entry[]): Promise<void> {
  try { await set(entriesKey(cardId), list); } catch { /* 儲存失敗不影響使用 */ }
}

/** 刪除卡片後移除它的快取，離線打開 App 時才不會再出現。 */
export async function removeCachedCard(cardId: number): Promise<void> {
  await setCachedCards((await getCachedCards()).filter((c) => c.id !== cardId));
  await del(entriesKey(cardId)).catch(() => {});
}

export async function clearCache(): Promise<void> {
  const cards = await getCachedCards();
  await Promise.all([del(CARDS), del(MEMBERS), ...cards.map((c) => del(entriesKey(c.id)))]).catch(() => {});
}
