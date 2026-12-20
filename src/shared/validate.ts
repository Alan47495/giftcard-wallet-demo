import { isBarcodeFormat, isValidFor } from './barcode';
import type { CardInput, CardUpdate, EntryInput } from './types';

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const err = <T>(error: string): Result<T> => ({ ok: false, error });

export function isValidDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

const MAX_AMOUNT = 100_000_000;
const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && Math.abs(n) <= MAX_AMOUNT;
const isPositiveInt = (n: unknown): n is number => isInt(n) && n > 0;

function asObject(x: unknown): Record<string, unknown> | null {
  return x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null;
}

/** null／undefined → null（未指定）；其他必須是正整數。 */
function memberId(x: unknown): number | null | undefined {
  if (x === null || x === undefined) return null;
  return isPositiveInt(x) ? x : undefined;
}

export function validateMemberName(x: unknown): Result<string> {
  const o = asObject(x);
  const name = typeof o?.name === 'string' ? o.name.trim() : '';
  if (name.length < 1 || name.length > 10) return err('名字需 1–10 字');
  return ok(name);
}

export function validateCardInput(x: unknown): Result<CardInput> {
  const o = asObject(x);
  if (!o) return err('資料格式錯誤');
  const name = typeof o.name === 'string' ? o.name.trim() : o.name == null ? '' : null;
  if (name === null) return err('名稱格式錯誤');
  if (name.length > 20) return err('名稱最多 20 字');
  const { barcode1, barcode1_format, barcode2, barcode2_format } = o;
  for (const [text, format] of [[barcode1, barcode1_format], [barcode2, barcode2_format]]) {
    if (typeof text !== 'string' || !isBarcodeFormat(format) || !isValidFor(format, text)) return err('條碼格式錯誤');
  }
  if (barcode1 === barcode2) return err('兩條條碼不能相同');
  if (!isPositiveInt(o.face_value)) return err('面額必須是正整數');
  const initial_balance = o.initial_balance ?? null;
  if (initial_balance !== null && !(isInt(initial_balance) && initial_balance >= 0 && initial_balance <= o.face_value)) {
    return err('目前餘額需介於 0 和面額之間');
  }
  const member_id = memberId(o.member_id);
  if (member_id === undefined) return err('使用者格式錯誤');
  return ok({
    name, barcode1: barcode1 as string, barcode1_format: barcode1_format as CardInput['barcode1_format'],
    barcode2: barcode2 as string, barcode2_format: barcode2_format as CardInput['barcode2_format'],
    face_value: o.face_value, initial_balance, member_id,
  });
}

export function validateCardUpdate(x: unknown): Result<CardUpdate> {
  const o = asObject(x);
  if (!o) return err('資料格式錯誤');
  const name = typeof o.name === 'string' ? o.name.trim() : '';
  if (name.length < 1 || name.length > 20) return err('名稱需 1–20 字');
  const archived = o.archived ?? false;
  if (typeof archived !== 'boolean') return err('封存狀態錯誤');
  return ok({ name, archived });
}

export function validateEntryInput(x: unknown): Result<EntryInput> {
  const o = asObject(x);
  if (!o) return err('資料格式錯誤');
  if (o.kind !== 'spend' && o.kind !== 'adjust') return err('類型錯誤');
  if (o.kind === 'spend' && !isPositiveInt(o.amount)) return err('金額必須是正整數');
  if (o.kind === 'adjust') {
    if (!isInt(o.amount)) return err('校正金額必須是整數');
    if (o.amount === 0) return err('校正金額不能為 0');
  }
  if (!isValidDate(o.date)) return err('日期格式錯誤');
  const note = o.note ?? '';
  if (typeof note !== 'string' || note.length > 200) return err('備註最多 200 字');
  const cid = o.client_id;
  const client_id = cid === null || cid === undefined || cid === '' ? null : typeof cid === 'string' && /^[\w-]{1,64}$/.test(cid) ? cid : undefined;
  if (client_id === undefined) return err('client_id 格式錯誤');
  const member_id = memberId(o.member_id);
  if (member_id === undefined) return err('使用者格式錯誤');
  return ok({ kind: o.kind, amount: o.amount as number, date: o.date, note, client_id, member_id });
}
