import type { Card, EntryInput } from '../../shared/types';
import { api, ApiError, NetworkError } from './api';
import type { ScannedPair } from './scanPair';

export type SaveResult =
  | { status: 'added'; card: Card }
  | { status: 'duplicate' }
  | { status: 'network' }
  | { status: 'error'; message: string };

/**
 * 批次掃描時存一張卡。uncertain 記錄上次斷線的組合：
 * 斷線時伺服器可能其實已經存好了，再掃到回 409 時當作這次加入的卡。
 */
export async function saveScanned(p: ScannedPair, face: number, uncertain: Set<string>, memberId: number | null = null): Promise<SaveResult> {
  try {
    const card = await api<Card>('/cards', { json: {
      name: '', barcode1: p.top.text, barcode1_format: p.top.format, barcode2: p.bottom.text, barcode2_format: p.bottom.format,
      face_value: face, initial_balance: null, member_id: memberId,
    } });
    return { status: 'added', card };
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) {
      const card = (e.data as { card?: Card } | null)?.card;
      if (uncertain.has(p.key) && card) {
        uncertain.delete(p.key);
        return { status: 'added', card };
      }
      return { status: 'duplicate' };
    }
    if (e instanceof NetworkError) {
      uncertain.add(p.key);
      return { status: 'network' };
    }
    return { status: 'error', message: e instanceof Error ? e.message : String(e) };
  }
}

/** 加卡時的餘額校正；client_id 固定，重按儲存時伺服器會去重，不會重複扣。 */
export function initialBalanceInput(card: Card, balance: number, date: string): EntryInput | null {
  const diff = balance - card.face_value;
  if (diff === 0) return null;
  return { kind: 'adjust', amount: diff, date, note: '加卡時的餘額', client_id: `init-${card.id}` };
}
