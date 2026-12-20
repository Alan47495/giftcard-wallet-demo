import { Hono } from 'hono';
import type { Card, MemberStats, SpendRecord } from '../../shared/types';
import { isValidDate } from '../../shared/validate';
import { CARD_SELECT } from '../db';
import type { AppEnv } from '../env';
import { HttpError } from '../http';

export const statsRoutes = new Hono<AppEnv>();

function dateParam(v: string | undefined, fallback: string): string {
  if (!v) return fallback;
  if (!isValidDate(v)) throw new HttpError(400, '日期格式錯誤');
  return v;
}

/** member 參數：省略代表所有人（undefined），none 代表未指定（null），其他是使用者 id。 */
function memberParam(v: string | undefined): number | null | undefined {
  if (v === undefined) return undefined;
  if (v === 'none') return null;
  if (!/^[1-9]\d*$/.test(v)) throw new HttpError(400, '使用者格式錯誤');
  return Number(v);
}

/** GET /api/stats/entries?member=&from=&to=：這個人的扣款（期間參數同下），由新到舊，含已封存卡片上的。member 必填。 */
statsRoutes.get('/entries', async (c) => {
  const member = memberParam(c.req.query('member'));
  if (member === undefined) throw new HttpError(400, '請指定使用者');
  const from = dateParam(c.req.query('from'), '0000-01-01');
  const to = dateParam(c.req.query('to'), '9999-12-31');
  const { results } = await c.env.DB.prepare(
    `SELECT e.*, c.name AS card_name, c.barcode1 AS card_barcode1 FROM entries e JOIN cards c ON c.id = e.card_id
     WHERE e.kind = 'spend' AND e.member_id IS ? AND e.date BETWEEN ? AND ? ORDER BY e.date DESC, e.id DESC`,
  ).bind(member, from, to).all<SpendRecord>();
  return c.json(results);
});

/** GET /api/stats/cards?member=&from=&to=：加卡紀錄（期間參數同下），由新到舊，含已封存的卡。可只看某個人加的。 */
statsRoutes.get('/cards', async (c) => {
  const from = dateParam(c.req.query('from'), '0000-01-01');
  const to = dateParam(c.req.query('to'), '9999-12-31');
  const member = memberParam(c.req.query('member'));
  const mine = member === undefined ? '' : 'AND c.member_id IS ?';
  const binds = member === undefined ? [from, to] : [from, to, member];
  const { results } = await c.env.DB
    .prepare(`${CARD_SELECT} WHERE date(c.created_at, '+8 hours') BETWEEN ? AND ? ${mine} GROUP BY c.id ORDER BY c.created_at DESC, c.id DESC`)
    .bind(...binds).all<Card>();
  return c.json(results);
});

/**
 * GET /api/stats?from=YYYY-MM-DD&to=YYYY-MM-DD（含頭尾，省略代表不限）。
 * 扣款依紀錄的日期；加卡依建立時間換成台北日期。每位使用者都列出，未指定的只在期間內有資料時列出。
 * total_spent、total_face 是不分期間的累計。
 */
statsRoutes.get('/', async (c) => {
  const from = dateParam(c.req.query('from'), '0000-01-01');
  const to = dateParam(c.req.query('to'), '9999-12-31');
  const { results } = await c.env.DB.prepare(`
    WITH spend AS (
      SELECT member_id, SUM(amount) AS spent, COUNT(*) AS spend_count FROM entries
      WHERE kind = 'spend' AND date BETWEEN ?1 AND ?2 GROUP BY member_id
    ), added AS (
      SELECT member_id, COUNT(*) AS cards_added, SUM(face_value) AS face_added FROM cards
      WHERE date(created_at, '+8 hours') BETWEEN ?1 AND ?2 GROUP BY member_id
    ), spend_all AS (
      SELECT member_id, SUM(amount) AS total_spent FROM entries WHERE kind = 'spend' GROUP BY member_id
    ), added_all AS (
      SELECT member_id, SUM(face_value) AS total_face FROM cards GROUP BY member_id
    ), who AS (
      SELECT id AS member_id, name, 0 AS unassigned FROM members
      UNION ALL SELECT NULL, '未指定', 1
    )
    SELECT w.member_id, w.name,
      COALESCE(s.spent, 0) AS spent, COALESCE(s.spend_count, 0) AS spend_count,
      COALESCE(a.cards_added, 0) AS cards_added, COALESCE(a.face_added, 0) AS face_added,
      COALESCE(sa.total_spent, 0) AS total_spent, COALESCE(aa.total_face, 0) AS total_face
    FROM who w
    LEFT JOIN spend s ON s.member_id IS w.member_id
    LEFT JOIN added a ON a.member_id IS w.member_id
    LEFT JOIN spend_all sa ON sa.member_id IS w.member_id
    LEFT JOIN added_all aa ON aa.member_id IS w.member_id
    WHERE w.member_id IS NOT NULL OR s.spent IS NOT NULL OR a.cards_added IS NOT NULL
    ORDER BY w.unassigned, w.member_id`).bind(from, to).all<MemberStats>();
  return c.json(results);
});
