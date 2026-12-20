import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({
  get: async (k: string) => store.get(k),
  set: async (k: string, v: unknown) => { store.set(k, v); },
  del: async (k: string) => { store.delete(k); },
}));

import type { Card, EntryInput } from '../../shared/types';
import { autoFlush, enqueue, flushQueue, getPending, localBalance, type Pending } from './queue';

const events: Event[] = [];
const toasts = () => events.filter((e) => e.type === 'toast').map((e) => (e as CustomEvent<string>).detail);
const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const input = (over: Partial<EntryInput> = {}): EntryInput => ({
  kind: 'spend', amount: 120, date: '2026-10-01', note: '', client_id: 'c1', ...over,
});

beforeEach(() => {
  store.clear();
  events.length = 0;
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('dispatchEvent', (e: Event) => { events.push(e); return true; });
});

describe('flushQueue', () => {
  it('補送到該卡的 entries API', async () => {
    const fetch = vi.fn(async () => json({ id: 1 }, 201));
    vi.stubGlobal('fetch', fetch);
    await enqueue({ card_id: 7, input: input() });
    await flushQueue();
    expect(fetch).toHaveBeenCalledWith('/api/cards/7/entries', expect.objectContaining({ method: 'POST' }));
    expect(await getPending()).toEqual([]);
  });
  it('補送成功後，快取的卡片餘額立刻扣掉（不必等重新抓清單）', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ id: 1 }, 201)));
    store.set('cards', [{ id: 7, balance: 500 }, { id: 8, balance: 300 }]);
    await enqueue({ card_id: 7, input: input({ amount: 120 }) });
    await flushQueue();
    expect(store.get('cards')).toEqual([{ id: 7, balance: 380 }, { id: 8, balance: 300 }]);
  });
  it('伺服器拒絕時捨棄並通知', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: '餘額不足，目前剩 50 元' }, 400)));
    await enqueue({ card_id: 1, input: input({ amount: 1200 }) });
    await flushQueue();
    expect(toasts()).toEqual(['待上傳扣款無法送出（2026-10-01 1,200 元）：餘額不足，目前剩 50 元']);
    expect(await getPending()).toEqual([]);
  });
  it('401、5xx、網路錯誤時保留', async () => {
    for (const f of [async () => json({ error: 'x' }, 401), async () => json({ error: 'x' }, 500), async () => { throw new TypeError('offline'); }]) {
      store.clear();
      vi.stubGlobal('fetch', vi.fn(f));
      await enqueue({ card_id: 1, input: input() });
      await flushQueue();
      expect(await getPending()).toHaveLength(1);
    }
    expect(toasts()).toEqual([]);
  });
});

describe('autoFlush', () => {
  it('網路恢復時會補送', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ id: 1 }, 201)));
    const win = new EventTarget();
    const doc = Object.assign(new EventTarget(), { visibilityState: 'hidden' });
    const stop = autoFlush(win, doc);
    await enqueue({ card_id: 1, input: input() });
    win.dispatchEvent(new Event('online'));
    await vi.waitFor(async () => expect(await getPending()).toEqual([]));
    stop();
  });
});

describe('localBalance', () => {
  it('扣掉同一張卡所有待上傳的扣款', () => {
    const card = { id: 1, balance: 500 } as Card;
    const pending: Pending[] = [
      { card_id: 1, input: input({ amount: 100, client_id: 'a' }) },
      { card_id: 1, input: input({ amount: 150, client_id: 'b' }) },
      { card_id: 2, input: input({ amount: 999, client_id: 'c' }) },
    ];
    expect(localBalance(card, pending)).toBe(250);
  });
});
