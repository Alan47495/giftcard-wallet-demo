import { describe, expect, it } from 'vitest';
import { addCard, call, cardInput, login } from './helpers';

describe('cards API', () => {
  it('新增卡片：餘額等於面額，名稱預設為「禮品卡 末4碼」', async () => {
    const cookie = await login();
    const res = await call(cookie, 'POST', '/api/cards', cardInput());
    expect(res.status).toBe(201);
    expect(res.data).toMatchObject({ name: '禮品卡 7890', face_value: 500, balance: 500, archived: 0 });
  });

  it('帶 initial_balance 時建立一筆加卡時的餘額校正', async () => {
    const cookie = await login();
    const card = await addCard(cookie, { initial_balance: 320, name: '生日' });
    expect(card).toMatchObject({ name: '生日', balance: 320 });
    const entries = await call(cookie, 'GET', `/api/cards/${card.id}/entries`);
    expect(entries.data).toHaveLength(1);
    expect(entries.data[0]).toMatchObject({ kind: 'adjust', amount: -180, note: '加卡時的餘額' });
  });

  it('initial_balance 等於面額時不建立紀錄', async () => {
    const cookie = await login();
    const card = await addCard(cookie, { initial_balance: 500 });
    expect((await call(cookie, 'GET', `/api/cards/${card.id}/entries`)).data).toEqual([]);
  });

  it('重複的條碼回 409 並附既有卡 id', async () => {
    const cookie = await login();
    const card = await addCard(cookie);
    const res = await call(cookie, 'POST', '/api/cards', cardInput({ face_value: 1000 }));
    expect(res.status).toBe(409);
    expect(res.data).toMatchObject({ error: '這張卡已經加過了', id: card.id });
  });

  it('上下順序相反的同一張卡也算重複，409 附上既有卡片', async () => {
    const cookie = await login();
    const card = await addCard(cookie);
    const res = await call(cookie, 'POST', '/api/cards', cardInput({ barcode1: 'PIN00001111', barcode2: 'GC1234567890' }));
    expect(res.status).toBe(409);
    expect(res.data).toMatchObject({ error: '這張卡已經加過了', id: card.id, card: { id: card.id, balance: 500 } });
  });

  it('驗證錯誤回 400', async () => {
    const res = await call(await login(), 'POST', '/api/cards', cardInput({ face_value: 0 }));
    expect(res.status).toBe(400);
    expect(res.data).toEqual({ error: '面額必須是正整數' });
  });

  it('清單只含未封存的卡；餘額 0 的排最後，其餘新到舊', async () => {
    const cookie = await login();
    const a = await addCard(cookie, { barcode1: 'A0000001', initial_balance: 0 });
    const b = await addCard(cookie, { barcode1: 'B0000002' });
    const c = await addCard(cookie, { barcode1: 'C0000003' });
    const d = await addCard(cookie, { barcode1: 'D0000004' });
    await call(cookie, 'PUT', `/api/cards/${d.id}`, { name: d.name, archived: true });
    const list = await call(cookie, 'GET', '/api/cards');
    expect(list.data.map((x: { id: number }) => x.id)).toEqual([c.id, b.id, a.id]);
    expect(list.data[2].balance).toBe(0);
    const archived = await call(cookie, 'GET', '/api/cards?archived=1');
    expect(archived.data.map((x: { id: number }) => x.id)).toEqual([d.id]);
  });

  it('PUT 可改名與封存，不能改面額', async () => {
    const cookie = await login();
    const card = await addCard(cookie);
    const res = await call(cookie, 'PUT', `/api/cards/${card.id}`, { name: '新名字', archived: true, face_value: 9999 });
    expect(res.status).toBe(200);
    expect(res.data).toMatchObject({ name: '新名字', archived: 1, face_value: 500, balance: 500 });
  });

  it('PUT 不存在的卡回 404', async () => {
    const res = await call(await login(), 'PUT', '/api/cards/999', { name: 'x', archived: false });
    expect(res.status).toBe(404);
    expect(res.data).toEqual({ error: '找不到這張卡' });
  });

  it('DELETE 刪除卡片與它的紀錄，之後可再加同一張卡', async () => {
    const cookie = await login();
    const card = await addCard(cookie, { initial_balance: 320 });
    const res = await call(cookie, 'DELETE', `/api/cards/${card.id}`);
    expect(res.status).toBe(200);
    expect(res.data).toEqual({ ok: true });
    expect((await call(cookie, 'GET', `/api/cards/${card.id}/entries`)).status).toBe(404);
    expect((await call(cookie, 'GET', '/api/cards')).data).toEqual([]);
    expect((await call(cookie, 'POST', '/api/cards', cardInput())).status).toBe(201);
  });

  it('DELETE 不存在的卡回 404', async () => {
    const res = await call(await login(), 'DELETE', '/api/cards/999');
    expect(res.status).toBe(404);
    expect(res.data).toEqual({ error: '找不到這張卡' });
  });

  it('未登入回 401', async () => {
    expect((await call(null, 'GET', '/api/cards')).status).toBe(401);
  });
});
