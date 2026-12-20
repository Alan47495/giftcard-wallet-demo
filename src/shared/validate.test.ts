import { describe, expect, it } from 'vitest';
import { validateCardInput, validateCardUpdate, validateEntryInput, validateMemberName } from './validate';

const card = (over: Record<string, unknown> = {}) => ({
  name: '', barcode1: 'ABC123', barcode1_format: 'CODE128', barcode2: 'XYZ789', barcode2_format: 'CODE128',
  face_value: 500, ...over,
});
const entry = (over: Record<string, unknown> = {}) => ({ kind: 'spend', amount: 100, date: '2026-10-25', note: '', ...over });

describe('validateCardInput', () => {
  it('合法輸入，initial_balance 預設 null', () => {
    const r = validateCardInput(card());
    expect(r).toEqual({ ok: true, value: { ...card(), initial_balance: null, member_id: null } });
  });
  it('面額必須是正整數', () => {
    expect(validateCardInput(card({ face_value: 0 }))).toEqual({ ok: false, error: '面額必須是正整數' });
  });
  it('目前餘額需介於 0 和面額之間', () => {
    expect(validateCardInput(card({ initial_balance: 600 }))).toEqual({ ok: false, error: '目前餘額需介於 0 和面額之間' });
    expect(validateCardInput(card({ initial_balance: -1 }))).toEqual({ ok: false, error: '目前餘額需介於 0 和面額之間' });
    expect(validateCardInput(card({ initial_balance: 0 }))).toMatchObject({ ok: true, value: { initial_balance: 0 } });
    expect(validateCardInput(card({ initial_balance: null }))).toMatchObject({ ok: true, value: { initial_balance: null } });
  });
  it('兩條條碼不能相同', () => {
    expect(validateCardInput(card({ barcode2: 'ABC123' }))).toEqual({ ok: false, error: '兩條條碼不能相同' });
  });
  it('條碼內容跟格式不符', () => {
    expect(validateCardInput(card({ barcode1_format: 'EAN13' }))).toEqual({ ok: false, error: '條碼格式錯誤' });
    expect(validateCardInput(card({ barcode2_format: 'QR' }))).toEqual({ ok: false, error: '條碼格式錯誤' });
  });
  it('名稱', () => {
    expect(validateCardInput(card({ name: '  ' }))).toMatchObject({ ok: true, value: { name: '' } });
    expect(validateCardInput(card({ name: 'a'.repeat(21) }))).toEqual({ ok: false, error: '名稱最多 20 字' });
  });
});

describe('validateCardUpdate', () => {
  it('名稱與封存狀態', () => {
    expect(validateCardUpdate({ name: ' 生日禮 ', archived: true })).toEqual({ ok: true, value: { name: '生日禮', archived: true } });
    expect(validateCardUpdate({ name: '', archived: false })).toEqual({ ok: false, error: '名稱需 1–20 字' });
    expect(validateCardUpdate({ name: 'x', archived: 'yes' })).toEqual({ ok: false, error: '封存狀態錯誤' });
  });
});

describe('validateEntryInput', () => {
  it('合法扣款', () => {
    expect(validateEntryInput(entry())).toEqual({ ok: true, value: { ...entry(), client_id: null, member_id: null } });
  });
  it('扣款金額必須是正整數', () => {
    expect(validateEntryInput(entry({ amount: 0 }))).toEqual({ ok: false, error: '金額必須是正整數' });
    expect(validateEntryInput(entry({ amount: -5 }))).toEqual({ ok: false, error: '金額必須是正整數' });
    expect(validateEntryInput(entry({ amount: 1.5 }))).toEqual({ ok: false, error: '金額必須是正整數' });
  });
  it('校正金額可正可負，不能為 0', () => {
    expect(validateEntryInput(entry({ kind: 'adjust', amount: 0 }))).toEqual({ ok: false, error: '校正金額不能為 0' });
    expect(validateEntryInput(entry({ kind: 'adjust', amount: -50 }))).toMatchObject({ ok: true, value: { amount: -50 } });
  });
  it('類型、日期、備註、client_id', () => {
    expect(validateEntryInput(entry({ kind: 'topup' }))).toEqual({ ok: false, error: '類型錯誤' });
    expect(validateEntryInput(entry({ date: '2026-02-30' }))).toEqual({ ok: false, error: '日期格式錯誤' });
    expect(validateEntryInput(entry({ note: 'a'.repeat(201) }))).toEqual({ ok: false, error: '備註最多 200 字' });
    expect(validateEntryInput(entry({ client_id: 'bad id!' }))).toEqual({ ok: false, error: 'client_id 格式錯誤' });
    expect(validateEntryInput(entry({ client_id: 'c-1' }))).toMatchObject({ ok: true, value: { client_id: 'c-1' } });
  });
});

describe('member_id', () => {
  it('卡片與紀錄可帶使用者 id，null 或省略代表未指定', () => {
    expect(validateCardInput(card({ member_id: 3 }))).toMatchObject({ ok: true, value: { member_id: 3 } });
    expect(validateEntryInput(entry({ member_id: null }))).toMatchObject({ ok: true, value: { member_id: null } });
    expect(validateEntryInput(entry({ member_id: 0 }))).toEqual({ ok: false, error: '使用者格式錯誤' });
    expect(validateCardInput(card({ member_id: '3' }))).toEqual({ ok: false, error: '使用者格式錯誤' });
  });
  it('使用者名字 1–10 字，前後空白會去掉', () => {
    expect(validateMemberName({ name: ' 媽媽 ' })).toEqual({ ok: true, value: '媽媽' });
    expect(validateMemberName({ name: '' })).toEqual({ ok: false, error: '名字需 1–10 字' });
    expect(validateMemberName({ name: 'a'.repeat(11) })).toEqual({ ok: false, error: '名字需 1–10 字' });
  });
});
