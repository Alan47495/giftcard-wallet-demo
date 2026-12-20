import { describe, expect, it } from 'vitest';
import type { Card } from '../../shared/types';
import { startupState } from './startup';

const one = [{ id: 1 } as Card];

describe('startupState', () => {
  it('取得卡片清單 → ready', () => {
    expect(startupState([], 'ok')).toBe('ready');
    expect(startupState(one, 'ok')).toBe('ready');
  });
  it('有快取但登入過期 → stale-auth（仍可看條碼）', () => {
    expect(startupState(one, 'unauthorized')).toBe('stale-auth');
  });
  it('沒有快取且未登入 → login', () => {
    expect(startupState([], 'unauthorized')).toBe('login');
  });
  it('離線 → offline', () => {
    expect(startupState(one, 'offline')).toBe('offline');
    expect(startupState([], 'offline')).toBe('offline');
  });
});
