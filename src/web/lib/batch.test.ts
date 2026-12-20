import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Card } from '../../shared/types';
import { initialBalanceInput, saveScanned } from './batch';
import type { ScannedPair } from './scanPair';

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const pair: ScannedPair = { top: { text: 'A1', format: 'CODE128' }, bottom: { text: 'B2', format: 'CODE128' }, key: 'A1|B2' };
const card = { id: 5, face_value: 500, balance: 500 } as Card;

beforeEach(() => { vi.stubGlobal('dispatchEvent', () => true); });

describe('saveScanned', () => {
  it('201 → added', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(card, 201)));
    expect(await saveScanned(pair, 500, new Set())).toEqual({ status: 'added', card });
  });
  it('409 → duplicate', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: '這張卡已經加過了', id: 5, card }, 409)));
    expect(await saveScanned(pair, 500, new Set())).toEqual({ status: 'duplicate' });
  });
  it('上次斷線（可能其實已存成功）再掃到回 409 → 當作這次加入', async () => {
    const uncertain = new Set<string>();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
    expect(await saveScanned(pair, 500, uncertain)).toEqual({ status: 'network' });
    vi.stubGlobal('fetch', vi.fn(async () => json({ error: '這張卡已經加過了', id: 5, card }, 409)));
    expect(await saveScanned(pair, 500, uncertain)).toEqual({ status: 'added', card });
  });
});

describe('initialBalanceInput', () => {
  it('跟面額相同時不需要校正', () => {
    expect(initialBalanceInput(card, 500, '2026-10-25')).toBeNull();
  });
  it('固定的 client_id，重按儲存不會重複扣', () => {
    expect(initialBalanceInput(card, 320, '2026-10-25')).toEqual({
      kind: 'adjust', amount: -180, date: '2026-10-25', note: '加卡時的餘額', client_id: 'init-5',
    });
  });
});
