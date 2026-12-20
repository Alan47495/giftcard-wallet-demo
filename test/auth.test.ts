import { describe, expect, it } from 'vitest';
import { makeToken, verifyToken } from '../src/worker/auth';
import { call, login } from './helpers';

describe('auth', () => {
  it('未登入回 401', async () => {
    const res = await call(null, 'GET', '/api/me');
    expect(res.status).toBe(401);
    expect(res.data).toEqual({ error: '請先登入' });
  });
  it('密碼錯誤回 401', async () => {
    const res = await call(null, 'POST', '/api/login', { password: 'nope' });
    expect(res.status).toBe(401);
    expect(res.data).toEqual({ error: '密碼錯誤' });
  });
  it('登入後可存取，cookie 屬性正確', async () => {
    const res = await call(null, 'POST', '/api/login', { password: 'test-pass' });
    expect(res.status).toBe(200);
    const setCookie = res.headers.get('set-cookie')!;
    expect(setCookie).toMatch(/^session=/);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    const me = await call(setCookie.split(';')[0], 'GET', '/api/me');
    expect(me.status).toBe(200);
  });
  it('竄改的 cookie 無效', async () => {
    const cookie = await login();
    const res = await call(cookie.replace(/\.[0-9a-f]+$/, '.' + '0'.repeat(64)), 'GET', '/api/me');
    expect(res.status).toBe(401);
  });
  it('過期 token 無效', async () => {
    const now = Date.now();
    const token = await makeToken('s', now - 31 * 24 * 3600_000);
    expect(await verifyToken('s', token, now)).toBe(false);
    expect(await verifyToken('s', await makeToken('s', now), now)).toBe(true);
    expect(await verifyToken('other', await makeToken('s', now), now)).toBe(false);
  });
  it('連續 5 次錯誤後鎖定，正確密碼也回 429', async () => {
    for (let i = 0; i < 5; i++) await call(null, 'POST', '/api/login', { password: 'bad' });
    const res = await call(null, 'POST', '/api/login', { password: 'test-pass' });
    expect(res.status).toBe(429);
    expect(res.data.error).toMatch(/^嘗試次數過多，請 1[45] 分鐘後再試$/);
  });
  it('同時送出 5 次錯誤密碼也會鎖定', async () => {
    await Promise.all(Array.from({ length: 5 }, () => call(null, 'POST', '/api/login', { password: 'bad' })));
    const res = await call(null, 'POST', '/api/login', { password: 'test-pass' });
    expect(res.status).toBe(429);
  });
  it('成功登入會重置失敗次數', async () => {
    for (let i = 0; i < 4; i++) await call(null, 'POST', '/api/login', { password: 'bad' });
    await login();
    for (let i = 0; i < 4; i++) await call(null, 'POST', '/api/login', { password: 'bad' });
    expect((await call(null, 'POST', '/api/login', { password: 'test-pass' })).status).toBe(200);
  });
  it('登出清除 cookie', async () => {
    const res = await call(await login(), 'POST', '/api/logout');
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toMatch(/session=;.*Max-Age=0/i);
  });
  it('不存在的 API 回 404 JSON', async () => {
    const res = await call(await login(), 'GET', '/api/nope');
    expect(res.status).toBe(404);
    expect(res.data).toEqual({ error: '找不到此 API' });
  });
});
