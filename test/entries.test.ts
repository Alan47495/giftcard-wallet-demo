import { describe, expect, it } from 'vitest';
import { addCard, call, login } from './helpers';

const spend = (amount: number, over: Record<string, unknown> = {}) => ({ kind: 'spend', amount, date: '2026-10-25', note: '', ...over });

async function setup() {
  const cookie = await login();
  const card = await addCard(cookie);
  const post = (body: unknown) => call(cookie, 'POST', `/api/cards/${card.id}/entries`, body);
  const balance = async () => (await call(cookie, 'GET', '/api/cards')).data.find((c: { id: number }) => c.id === card.id).balance;
  return { cookie, card, post, balance };
}

describe('entries API', () => {
  it('扣款後餘額減少', async () => {
    const { post, balance } = await setup();
    const res = await post(spend(120, { note: '咖啡' }));
    expect(res.status).toBe(201);
    expect(res.data).toMatchObject({ kind: 'spend', amount: 120, note: '咖啡' });
    expect(await balance()).toBe(380);
  });

  it('扣款超過餘額回 400', async () => {
    const { post, balance } = await setup();
    const res = await post(spend(600));
    expect(res.status).toBe(400);
    expect(res.data).toEqual({ error: '餘額不足，目前剩 500 元' });
    expect(await balance()).toBe(500);
  });

  it('扣到剛好 0 可以', async () => {
    const { post, balance } = await setup();
    expect((await post(spend(500))).status).toBe(201);
    expect(await balance()).toBe(0);
  });

  it('同一個 client_id 只扣一次', async () => {
    const { post, balance } = await setup();
    const first = await post(spend(100, { client_id: 'c-1' }));
    const second = await post(spend(100, { client_id: 'c-1' }));
    expect(second.status).toBe(200);
    expect(second.data).toEqual(first.data);
    expect(await balance()).toBe(400);
  });

  it('修改扣款不能讓餘額變負', async () => {
    const { cookie, post, balance } = await setup();
    const e = (await post(spend(120))).data;
    const bad = await call(cookie, 'PUT', `/api/entries/${e.id}`, spend(501));
    expect(bad.status).toBe(400);
    expect(bad.data).toEqual({ error: '餘額不足，目前剩 380 元' });
    const good = await call(cookie, 'PUT', `/api/entries/${e.id}`, spend(200, { note: '改' }));
    expect(good.status).toBe(200);
    expect(good.data).toMatchObject({ amount: 200, note: '改' });
    expect(await balance()).toBe(300);
  });

  it('刪除會讓餘額變負的正向校正回 400；刪除扣款可以', async () => {
    const { cookie, post, balance } = await setup();
    const adj = (await post({ kind: 'adjust', amount: 100, date: '2026-10-25', note: '校正餘額' })).data;
    const sp = (await post(spend(550))).data;
    const bad = await call(cookie, 'DELETE', `/api/entries/${adj.id}`);
    expect(bad.status).toBe(400);
    expect(bad.data).toEqual({ error: '餘額不足，目前剩 50 元' });
    expect((await call(cookie, 'DELETE', `/api/entries/${sp.id}`)).status).toBe(200);
    expect(await balance()).toBe(600);
  });

  it('負向校正不能讓餘額變負', async () => {
    const { post } = await setup();
    const res = await post({ kind: 'adjust', amount: -501, date: '2026-10-25', note: '' });
    expect(res.status).toBe(400);
  });

  it('封存的卡不能新增紀錄', async () => {
    const { cookie, card, post } = await setup();
    await call(cookie, 'PUT', `/api/cards/${card.id}`, { name: card.name, archived: true });
    const res = await post(spend(10));
    expect(res.status).toBe(400);
    expect(res.data).toEqual({ error: '這張卡已封存' });
  });

  it('紀錄依日期新到舊排列', async () => {
    const { cookie, card, post } = await setup();
    await post(spend(10, { date: '2026-10-01' }));
    await post(spend(20, { date: '2026-10-20' }));
    const list = await call(cookie, 'GET', `/api/cards/${card.id}/entries`);
    expect(list.data.map((e: { amount: number }) => e.amount)).toEqual([20, 10]);
  });

  it('不存在的紀錄回 404', async () => {
    const cookie = await login();
    const put = await call(cookie, 'PUT', '/api/entries/999', spend(1));
    expect(put.status).toBe(404);
    expect(put.data).toEqual({ error: '找不到這筆紀錄' });
    expect((await call(cookie, 'DELETE', '/api/entries/999')).status).toBe(404);
  });

  it('驗證錯誤回 400', async () => {
    const { post } = await setup();
    const res = await post(spend(0));
    expect(res.status).toBe(400);
    expect(res.data).toEqual({ error: '金額必須是正整數' });
  });
});
