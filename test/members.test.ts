import { describe, expect, it } from 'vitest';
import { addCard, call, login } from './helpers';

const spend = (amount: number, over: Record<string, unknown> = {}) => ({ kind: 'spend', amount, date: '2026-10-25', note: '', ...over });

async function addMember(cookie: string, name: string) {
  const res = await call(cookie, 'POST', '/api/members', { name });
  if (res.status !== 201) throw new Error(`addMember failed: ${res.status} ${JSON.stringify(res.data)}`);
  return res.data;
}

describe('members API', () => {
  it('新增、列出、改名', async () => {
    const cookie = await login();
    const mom = await addMember(cookie, ' 媽媽 ');
    expect(mom).toMatchObject({ name: '媽媽' });
    await addMember(cookie, '爸爸');
    const renamed = await call(cookie, 'PUT', `/api/members/${mom.id}`, { name: '老媽' });
    expect(renamed.data).toMatchObject({ id: mom.id, name: '老媽' });
    const list = await call(cookie, 'GET', '/api/members');
    expect(list.data.map((m: { name: string }) => m.name)).toEqual(['老媽', '爸爸']);
  });

  it('名字重複回 409，改成自己原本的名字可以', async () => {
    const cookie = await login();
    const mom = await addMember(cookie, '媽媽');
    expect((await call(cookie, 'POST', '/api/members', { name: '媽媽' })).status).toBe(409);
    expect((await call(cookie, 'PUT', `/api/members/${mom.id}`, { name: '媽媽' })).status).toBe(200);
  });

  it('加卡與扣款記下使用者；不存在的使用者存成未指定', async () => {
    const cookie = await login();
    const mom = await addMember(cookie, '媽媽');
    const card = await addCard(cookie, { member_id: mom.id });
    expect(card.member_id).toBe(mom.id);
    const a = await call(cookie, 'POST', `/api/cards/${card.id}/entries`, spend(100, { member_id: mom.id }));
    expect(a.data.member_id).toBe(mom.id);
    const b = await call(cookie, 'POST', `/api/cards/${card.id}/entries`, spend(50, { member_id: 999 }));
    expect(b.status).toBe(201);
    expect(b.data.member_id).toBeNull();
    const edited = await call(cookie, 'PUT', `/api/entries/${b.data.id}`, spend(50, { member_id: mom.id }));
    expect(edited.data.member_id).toBe(mom.id);
  });

  it('刪除使用者：卡和紀錄保留，改成未指定', async () => {
    const cookie = await login();
    const mom = await addMember(cookie, '媽媽');
    const card = await addCard(cookie, { member_id: mom.id });
    await call(cookie, 'POST', `/api/cards/${card.id}/entries`, spend(100, { member_id: mom.id }));
    expect((await call(cookie, 'DELETE', `/api/members/${mom.id}`)).data).toEqual({ ok: true });
    expect((await call(cookie, 'GET', '/api/members')).data).toEqual([]);
    const cards = await call(cookie, 'GET', '/api/cards');
    expect(cards.data[0]).toMatchObject({ id: card.id, member_id: null, balance: 400 });
    const entries = await call(cookie, 'GET', `/api/cards/${card.id}/entries`);
    expect(entries.data[0].member_id).toBeNull();
  });

  it('不存在的使用者回 404', async () => {
    const cookie = await login();
    expect((await call(cookie, 'PUT', '/api/members/999', { name: 'x' })).status).toBe(404);
    expect((await call(cookie, 'DELETE', '/api/members/999')).status).toBe(404);
  });
});

describe('stats API', () => {
  it('依期間統計每位使用者的扣款與加卡，未指定的有資料才列出', async () => {
    const cookie = await login();
    const mom = await addMember(cookie, '媽媽');
    const dad = await addMember(cookie, '爸爸');
    const c1 = await addCard(cookie, { member_id: mom.id, barcode1: 'A0000001' });
    const c2 = await addCard(cookie, { barcode1: 'B0000002', face_value: 1000 });
    const post = (cardId: number, body: unknown) => call(cookie, 'POST', `/api/cards/${cardId}/entries`, body);
    await post(c1.id, spend(100, { member_id: mom.id, date: '2026-10-01' }));
    await post(c1.id, spend(50, { member_id: mom.id, date: '2026-09-30' }));
    await post(c2.id, spend(300, { member_id: dad.id, date: '2026-10-31' }));
    await post(c2.id, { kind: 'adjust', amount: -20, date: '2026-10-05', note: '' });

    const oct = await call(cookie, 'GET', '/api/stats?from=2026-10-01&to=2026-10-31');
    expect(oct.status).toBe(200);
    const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
    const addedInOct = today >= '2026-10-01' && today <= '2026-10-31';
    expect(oct.data).toEqual([
      { member_id: mom.id, name: '媽媽', spent: 100, spend_count: 1, cards_added: addedInOct ? 1 : 0, face_added: addedInOct ? 500 : 0, total_spent: 150, total_face: 500 },
      { member_id: dad.id, name: '爸爸', spent: 300, spend_count: 1, cards_added: 0, face_added: 0, total_spent: 300, total_face: 0 },
      ...(addedInOct ? [{ member_id: null, name: '未指定', spent: 0, spend_count: 0, cards_added: 1, face_added: 1000, total_spent: 0, total_face: 1000 }] : []),
    ]);

    const all = await call(cookie, 'GET', '/api/stats');
    expect(all.data.map((r: { name: string; spent: number }) => [r.name, r.spent]))
      .toEqual([['媽媽', 150], ['爸爸', 300], ['未指定', 0]]);
  });

  it('加卡紀錄：期間內的卡由新到舊，含已封存的，記下是誰加的', async () => {
    const cookie = await login();
    const mom = await addMember(cookie, '媽媽');
    const a = await addCard(cookie, { barcode1: 'A0000001', member_id: mom.id });
    const b = await addCard(cookie, { barcode1: 'B0000002', initial_balance: 320 });
    await call(cookie, 'PUT', `/api/cards/${a.id}`, { name: a.name, archived: true });

    const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
    const res = await call(cookie, 'GET', `/api/stats/cards?from=${today}&to=${today}`);
    expect(res.status).toBe(200);
    expect(res.data.map((c: { id: number }) => c.id)).toEqual([b.id, a.id]);
    expect(res.data[0]).toMatchObject({ member_id: null, face_value: 500, balance: 320, archived: 0 });
    expect(res.data[1]).toMatchObject({ member_id: mom.id, archived: 1 });

    expect((await call(cookie, 'GET', '/api/stats/cards?from=2000-01-01&to=2000-12-31')).data).toEqual([]);
    expect((await call(cookie, 'GET', '/api/stats/cards')).data).toHaveLength(2);
    expect((await call(cookie, 'GET', '/api/stats/cards?to=2026-13-01')).status).toBe(400);
  });

  it('個人消費紀錄：只列這個人期間內的扣款，由新到舊，附卡片名稱與條碼，不含校正', async () => {
    const cookie = await login();
    const mom = await addMember(cookie, '媽媽');
    const dad = await addMember(cookie, '爸爸');
    const c1 = await addCard(cookie, { name: '生日卡', barcode1: 'A0001234', member_id: dad.id });
    const c2 = await addCard(cookie, { name: '中秋卡', barcode1: 'B0005678', face_value: 1000 });
    const post = (cardId: number, body: unknown) => call(cookie, 'POST', `/api/cards/${cardId}/entries`, body);
    const old = await post(c1.id, spend(50, { member_id: mom.id, date: '2026-09-30' }));
    const oct1 = await post(c1.id, spend(100, { member_id: mom.id, date: '2026-10-01', note: '咖啡' }));
    const oct2 = await post(c2.id, spend(30, { member_id: mom.id, date: '2026-10-31' }));
    await post(c2.id, spend(300, { member_id: dad.id, date: '2026-10-15' }));
    const unassigned = await post(c2.id, spend(20, { date: '2026-10-15' }));
    await post(c2.id, { kind: 'adjust', amount: -20, date: '2026-10-05', note: '', member_id: mom.id });

    const res = await call(cookie, 'GET', `/api/stats/entries?member=${mom.id}&from=2026-10-01&to=2026-10-31`);
    expect(res.status).toBe(200);
    expect(res.data.map((e: { id: number }) => e.id)).toEqual([oct2.data.id, oct1.data.id]);
    expect(res.data[1]).toMatchObject({ amount: 100, note: '咖啡', date: '2026-10-01', card_id: c1.id, card_name: '生日卡', card_barcode1: 'A0001234' });

    const everything = await call(cookie, 'GET', `/api/stats/entries?member=${mom.id}`);
    expect(everything.data.map((e: { id: number }) => e.id)).toEqual([oct2.data.id, oct1.data.id, old.data.id]);

    const none = await call(cookie, 'GET', '/api/stats/entries?member=none');
    expect(none.data.map((e: { id: number }) => e.id)).toEqual([unassigned.data.id]);
  });

  it('個人加卡紀錄：只列這個人加的卡；未指定用 none', async () => {
    const cookie = await login();
    const mom = await addMember(cookie, '媽媽');
    const a = await addCard(cookie, { barcode1: 'A0000001', member_id: mom.id });
    const b = await addCard(cookie, { barcode1: 'B0000002' });
    await call(cookie, 'POST', `/api/cards/${b.id}/entries`, spend(10, { member_id: mom.id }));

    const mine = await call(cookie, 'GET', `/api/stats/cards?member=${mom.id}`);
    expect(mine.data.map((c: { id: number }) => c.id)).toEqual([a.id]);
    const none = await call(cookie, 'GET', '/api/stats/cards?member=none');
    expect(none.data.map((c: { id: number }) => c.id)).toEqual([b.id]);
  });

  it('member 參數格式錯誤回 400', async () => {
    const cookie = await login();
    for (const path of ['/api/stats/entries?member=abc', '/api/stats/cards?member=0', '/api/stats/entries?member=1.5']) {
      expect((await call(cookie, 'GET', path)).status).toBe(400);
    }
  });

  it('沒有資料時只列出使用者，日期格式錯誤回 400', async () => {
    const cookie = await login();
    await addMember(cookie, '媽媽');
    const res = await call(cookie, 'GET', '/api/stats?from=2026-01-01&to=2026-01-31');
    expect(res.data).toEqual([{ member_id: expect.any(Number), name: '媽媽', spent: 0, spend_count: 0, cards_added: 0, face_added: 0, total_spent: 0, total_face: 0 }]);
    expect((await call(cookie, 'GET', '/api/stats?from=2026-13-01')).status).toBe(400);
  });
});
