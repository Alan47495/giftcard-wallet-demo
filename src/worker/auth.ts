import { Hono, type MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { AppEnv } from './env';
import { HttpError, readJson } from './http';

const COOKIE = 'session';
const MAX_AGE = 30 * 24 * 3600; // 秒
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60_000;
const PUBLIC_PATHS = new Set(['/api/login', '/api/logout']);

const enc = new TextEncoder();

export async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/** token = 到期毫秒.HMAC(到期毫秒) */
export async function makeToken(secret: string, now = Date.now()): Promise<string> {
  const exp = String(now + MAX_AGE * 1000);
  return `${exp}.${await hmac(secret, exp)}`;
}

export async function verifyToken(secret: string, token: string, now = Date.now()): Promise<boolean> {
  const [exp, sig] = token.split('.');
  if (!exp || !sig || !(Number(exp) > now)) return false;
  return timingSafeEqual(sig, await hmac(secret, exp));
}

export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (PUBLIC_PATHS.has(c.req.path)) return next();
  const token = getCookie(c, COOKIE);
  if (!token || !(await verifyToken(c.env.SESSION_SECRET, token))) return c.json({ error: '請先登入' }, 401);
  await next();
};

export const authRoutes = new Hono<AppEnv>();

authRoutes.post('/login', async (c) => {
  // 密碼 secret 沒設好（空字串或未設定）時一律拒絕，避免變成不用密碼就能登入
  if (!c.env.APP_PASSWORD) throw new HttpError(503, '尚未設定登入密碼');
  const db = c.env.DB;
  const now = new Date();
  const nowIso = now.toISOString();
  const lockedError = async () => {
    const row = await db.prepare('SELECT locked_until FROM login_attempts WHERE id = 1').first<{ locked_until: string | null }>();
    const until = row?.locked_until ? Date.parse(row.locked_until) : now.getTime() + LOCK_MS;
    return new HttpError(429, `嘗試次數過多，請 ${Math.max(1, Math.ceil((until - now.getTime()) / 60_000))} 分鐘後再試`);
  };
  const lock = () => db.prepare('UPDATE login_attempts SET locked_until = ? WHERE id = 1 AND locked_until IS NULL')
    .bind(new Date(now.getTime() + LOCK_MS).toISOString()).run();

  // 先以單一 UPDATE 原子地佔用一次嘗試，再比對密碼；同時送出的請求不會讀到相同的次數。
  // 鎖定中則沒有列被更新；鎖定過期後重新從 1 起算。
  const attempt = await db.prepare(
    `UPDATE login_attempts
     SET failures = CASE WHEN locked_until IS NULL THEN failures + 1 ELSE 1 END, locked_until = NULL
     WHERE id = 1 AND (locked_until IS NULL OR locked_until <= ?) RETURNING failures`,
  ).bind(nowIso).first<{ failures: number }>();
  if (!attempt) throw await lockedError();
  if (attempt.failures > MAX_FAILURES) {
    await lock();
    throw await lockedError();
  }

  const body = (await readJson(c)) as { password?: unknown } | null;
  const password = typeof body?.password === 'string' ? body.password : '';
  const secret = c.env.SESSION_SECRET;
  const matches = timingSafeEqual(await hmac(secret, password), await hmac(secret, c.env.APP_PASSWORD));
  if (!matches) {
    if (attempt.failures >= MAX_FAILURES) await lock();
    throw new HttpError(401, '密碼錯誤');
  }
  await db.prepare('UPDATE login_attempts SET failures = 0, locked_until = NULL WHERE id = 1').run();
  setCookie(c, COOKIE, await makeToken(secret), { httpOnly: true, secure: true, sameSite: 'Lax', path: '/', maxAge: MAX_AGE });
  return c.json({ ok: true });
});

authRoutes.post('/logout', (c) => {
  deleteCookie(c, COOKIE, { path: '/', secure: true });
  return c.json({ ok: true });
});

authRoutes.get('/me', (c) => c.json({ ok: true }));
