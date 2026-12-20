import { useState } from 'react';
import type { Member } from '../../shared/types';
import { useCards } from './cards';

// 這支手機預設是哪位使用者。只是方便選擇，存在瀏覽器裡，清掉也沒關係。
const KEY = 'me';

export function getMe(): number | null {
  try {
    const v = Number(localStorage.getItem(KEY));
    return Number.isInteger(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

export function setMe(id: number | null): void {
  try {
    if (id === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, String(id));
  } catch { /* 無法儲存時每次手動選 */ }
  dispatchEvent(new Event('mechange'));
}

/** 預設是這支手機的使用者；那位使用者已被刪除時改成未指定。 */
export function defaultMember(members: Member[]): number | null {
  const me = getMe();
  return members.some((m) => m.id === me) ? me : null;
}

/** 表單裡「誰」的選擇，預設這支手機的使用者。 */
export function useMemberChoice(initial?: number | null) {
  const { members } = useCards();
  return useState<number | null>(() => (initial !== undefined ? initial : defaultMember(members)));
}

export const memberName = (members: Member[], id: number | null) =>
  (id === null ? null : members.find((m) => m.id === id)?.name) ?? '未指定';
