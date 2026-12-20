import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, NetworkError, REQUEST_TIMEOUT_MS } from './api';

afterEach(() => { vi.useRealTimers(); });

describe('api', () => {
  it('請求卡住時逾時並視為網路錯誤', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('dispatchEvent', () => true);
    // 永遠不回應，除非被 abort
    vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => new Promise((_res, rej) => {
      init.signal?.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')));
    })));
    let result: unknown = 'pending';
    api('/cards').then(() => { result = 'resolved'; }, (e) => { result = e; });
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS ?? 15_000);
    expect(result).toBeInstanceOf(NetworkError);
  });
});
