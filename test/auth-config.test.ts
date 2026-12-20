import { createExecutionContext, env, waitOnExecutionContext } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import worker from '../src/worker/index';

async function loginWith(appPassword: string, password: string) {
  const ctx = createExecutionContext();
  const req = new Request('https://app.test/api/login', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password }),
  });
  const res = await worker.fetch(req, { ...env, APP_PASSWORD: appPassword }, ctx);
  await waitOnExecutionContext(ctx);
  return { status: res.status, body: await res.json() };
}

describe('密碼未設定', () => {
  it('APP_PASSWORD 為空字串時，空密碼不能登入', async () => {
    expect(await loginWith('', '')).toEqual({ status: 503, body: { error: '尚未設定登入密碼' } });
  });
  it('APP_PASSWORD 為空字串時，任何密碼都不能登入', async () => {
    expect((await loginWith('', 'anything')).status).toBe(503);
  });
});
