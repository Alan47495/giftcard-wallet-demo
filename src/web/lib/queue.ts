import { get, set } from 'idb-keyval';
import { entryDelta } from '../../shared/balance';
import { money } from '../../shared/format';
import type { Card, EntryInput } from '../../shared/types';
import { api, ApiError, NetworkError } from './api';
import { adjustCachedBalance } from './cache';
import { showToast } from './toast';

/** 離線時先存在手機上的扣款。 */
export interface Pending { card_id: number; input: EntryInput }

const KEY = 'pending-entries';
let flushing = false;

export async function getPending(): Promise<Pending[]> {
  return (await get<Pending[]>(KEY)) ?? [];
}

async function update(fn: (list: Pending[]) => Pending[]) {
  await set(KEY, fn(await getPending()));
  dispatchEvent(new Event('queuechange'));
}

export const enqueue = (p: Pending) => update((list) => [...list, p]);

/** 送出扣款；沒網路或登入過期時先存在手機上（回傳 'queued'）。其他錯誤照常丟出。 */
export async function submitSpend(cardId: number, input: EntryInput): Promise<'sent' | 'queued'> {
  try {
    await api(`/cards/${cardId}/entries`, { json: input });
    return 'sent';
  } catch (e) {
    if (!(e instanceof NetworkError || (e instanceof ApiError && e.status === 401))) throw e;
    await enqueue({ card_id: cardId, input });
    return 'queued';
  }
}

/** 卡片刪除後，它待上傳的扣款也不用送了。 */
export const dropPendingForCard = (cardId: number) => update((list) => list.filter((p) => p.card_id !== cardId));

/** 卡片餘額再扣掉這張卡所有待上傳的扣款。 */
export function localBalance(card: Card, pending: Pending[]): number {
  return pending.reduce((b, p) => (p.card_id === card.id && p.input.kind === 'spend' ? b - p.input.amount : b), card.balance);
}

/** 依序補送。網路錯誤、401、5xx 時停止（之後再試）；其他 4xx 代表資料本身有問題，捨棄並通知。 */
export async function flushQueue(): Promise<void> {
  if (flushing || !navigator.onLine) return;
  flushing = true;
  try {
    for (const p of await getPending()) {
      const id = p.input.client_id;
      try {
        await api(`/cards/${p.card_id}/entries`, { json: p.input });
        // 從佇列移除前先扣快取餘額，否則重新抓清單失敗時餘額會暫時變高
        await adjustCachedBalance(p.card_id, entryDelta(p.input));
      } catch (e) {
        if (e instanceof NetworkError || (e instanceof ApiError && (e.status === 401 || e.status >= 500))) break;
        console.error('無法上傳，已捨棄', e, p);
        const reason = e instanceof Error ? e.message : String(e);
        showToast(`待上傳扣款無法送出（${p.input.date} ${money(p.input.amount)} 元）：${reason}`);
      }
      await update((list) => list.filter((x) => x.input.client_id !== id));
    }
  } finally {
    flushing = false;
  }
}

/** 開始時、網路恢復時、App 回到前景時補送（回應遺失時 navigator.onLine 仍為 true，不會觸發 online）。 */
export function autoFlush(win: EventTarget, doc: EventTarget & { visibilityState: string }): () => void {
  const flush = () => { void flushQueue(); };
  const onVisible = () => { if (doc.visibilityState === 'visible') flush(); };
  flush();
  win.addEventListener('online', flush);
  doc.addEventListener('visibilitychange', onVisible);
  return () => {
    win.removeEventListener('online', flush);
    doc.removeEventListener('visibilitychange', onVisible);
  };
}
