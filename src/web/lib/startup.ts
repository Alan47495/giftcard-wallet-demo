import type { Card } from '../../shared/types';

export type AppStatus = 'ready' | 'stale-auth' | 'offline' | 'login';

/** 依快取與這次抓卡片清單的結果決定 App 狀態。登入過期但有快取時，仍讓使用者看條碼。 */
export function startupState(cached: Card[], fetchResult: 'ok' | 'unauthorized' | 'offline'): AppStatus {
  if (fetchResult === 'ok') return 'ready';
  if (fetchResult === 'offline') return 'offline';
  return cached.length ? 'stale-auth' : 'login';
}
