import { SELF } from 'cloudflare:test';

const BASE = 'https://app.test';

export interface Res { status: number; headers: Headers; raw: Uint8Array; data: any }

/** 發出請求並讀完 body（pool-workers 要求每個 body 都要被讀取）。 */
export async function call(cookie: string | null, method: string, path: string, body?: unknown): Promise<Res> {
  const headers: Record<string, string> = {};
  if (cookie) headers.cookie = cookie;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['content-type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await SELF.fetch(`${BASE}${path}`, { method, headers, body: payload });
  const raw = new Uint8Array(await res.arrayBuffer());
  const text = new TextDecoder().decode(raw);
  const data = (res.headers.get('content-type') ?? '').includes('json') ? JSON.parse(text) : text;
  return { status: res.status, headers: res.headers, raw, data };
}

export async function login(password = 'test-pass'): Promise<string> {
  const res = await call(null, 'POST', '/api/login', { password });
  if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
  return res.headers.get('set-cookie')!.split(';')[0];
}

export const cardInput = (over: Record<string, unknown> = {}) => ({
  name: '', barcode1: 'GC1234567890', barcode1_format: 'CODE128', barcode2: 'PIN00001111', barcode2_format: 'CODE128',
  face_value: 500, ...over,
});

export async function addCard(cookie: string, over: Record<string, unknown> = {}) {
  const res = await call(cookie, 'POST', '/api/cards', cardInput(over));
  if (res.status !== 201) throw new Error(`addCard failed: ${res.status} ${JSON.stringify(res.data)}`);
  return res.data;
}
