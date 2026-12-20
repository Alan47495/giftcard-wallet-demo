/** JsBarcode 的格式名稱。 */
export type BarcodeFormat = 'CODE128' | 'CODE39' | 'CODE93' | 'ITF' | 'EAN13' | 'EAN8' | 'codabar';

export interface Barcode { text: string; format: BarcodeFormat }

export interface Card {
  id: number;
  name: string;
  barcode1: string;
  barcode1_format: BarcodeFormat;
  barcode2: string;
  barcode2_format: BarcodeFormat;
  face_value: number;
  archived: 0 | 1;
  created_at: string;
  balance: number;
  member_id: number | null; // 誰加的卡
}

export interface Member { id: number; name: string; created_at: string }

/** 統計：某段期間每位使用者的扣款與加卡。member_id 為 null 代表未指定。 */
export interface MemberStats {
  member_id: number | null;
  name: string;
  spent: number;
  spend_count: number;
  cards_added: number;
  face_added: number;
  /** 不分期間的累計：扣款合計與儲值（這個人加的卡的面額合計）。 */
  total_spent: number;
  total_face: number;
}

/** 新增卡片時送出的資料。initial_balance 為 null 代表等於面額。 */
export interface CardInput {
  name: string;
  barcode1: string;
  barcode1_format: BarcodeFormat;
  barcode2: string;
  barcode2_format: BarcodeFormat;
  face_value: number;
  initial_balance: number | null;
  member_id: number | null;
}

export interface CardUpdate { name: string; archived: boolean }

export type EntryKind = 'spend' | 'adjust';

export interface Entry {
  id: number;
  card_id: number;
  kind: EntryKind;
  amount: number; // spend: > 0（扣款）；adjust: 可正可負
  date: string;
  note: string;
  client_id: string | null;
  member_id: number | null; // 誰用的
  created_at: string;
  updated_at: string;
}

/** 個人統計裡的一筆扣款，附上是哪張卡。 */
export interface SpendRecord extends Entry {
  card_name: string;
  card_barcode1: string;
}

export interface EntryInput {
  kind: EntryKind;
  amount: number;
  date: string;
  note: string;
  client_id: string | null;
  /** 舊版手機存的待上傳扣款沒有這個欄位，視為未指定。 */
  member_id?: number | null;
}
