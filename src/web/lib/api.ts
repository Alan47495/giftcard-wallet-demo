export class ApiError extends Error {
  constructor(public status: number, message: string, public data: unknown = null) {
    super(message);
  }
}
export class NetworkError extends Error {}

interface Init { method?: string; json?: unknown; body?: BodyInit }

/** 店裡訊號差時 fetch 可能卡很久，超過這個時間就當作沒網路。 */
export const REQUEST_TIMEOUT_MS = 10_000;

export async function api<T>(path: string, init: Init = {}): Promise<T> {
  const hasJson = init.json !== undefined;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: init.method ?? (hasJson || init.body ? 'POST' : 'GET'),
      headers: hasJson ? { 'content-type': 'application/json' } : undefined,
      body: hasJson ? JSON.stringify(init.json) : init.body,
      credentials: 'same-origin',
      signal: ctrl.signal,
    });
  } catch {
    throw new NetworkError('無法連線，請檢查網路');
  } finally {
    clearTimeout(timer);
  }
  const data = (res.headers.get('content-type') ?? '').includes('json') ? await res.json() : null;
  if (!res.ok) {
    if (res.status === 401 && path !== '/login') dispatchEvent(new Event('unauthorized'));
    throw new ApiError(res.status, (data as { error?: string } | null)?.error ?? `錯誤 ${res.status}`, data);
  }
  return data as T;
}
