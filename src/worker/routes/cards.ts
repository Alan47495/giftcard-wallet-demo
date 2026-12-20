import { Hono } from 'hono';
import { lastFour } from '../../shared/barcode';
import { todayTaipei } from '../../shared/dates';
import type { Card } from '../../shared/types';
import { validateCardInput, validateCardUpdate } from '../../shared/validate';
import { CARD_SELECT, getCard, MEMBER_OR_NULL } from '../db';
import type { AppEnv } from '../env';
import { HttpError, readJson } from '../http';

export const cardRoutes = new Hono<AppEnv>();

cardRoutes.get('/', async (c) => {
  const archived = c.req.query('archived') === '1' ? 1 : 0;
  const { results } = await c.env.DB
    .prepare(`${CARD_SELECT} WHERE c.archived = ? GROUP BY c.id ORDER BY balance = 0, c.id DESC`)
    .bind(archived).all<Card>();
  return c.json(results);
});

cardRoutes.post('/', async (c) => {
  const v = validateCardInput(await readJson(c));
  if (!v.ok) throw new HttpError(400, v.error);
  const t = v.value;
  const db = c.env.DB;
  // 卡片上下顛倒掃到時兩條順序相反，也算同一張
  const dup = await db.prepare('SELECT id FROM cards WHERE (barcode1 = ? AND barcode2 = ?) OR (barcode1 = ? AND barcode2 = ?)')
    .bind(t.barcode1, t.barcode2, t.barcode2, t.barcode1).first<{ id: number }>();
  if (dup) throw new HttpError(409, '這張卡已經加過了', { id: dup.id, card: await getCard(db, dup.id) });
  const now = new Date().toISOString();
  const insert = db.prepare(
    `INSERT INTO cards (name, barcode1, barcode1_format, barcode2, barcode2_format, face_value, created_at, member_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ${MEMBER_OR_NULL}) RETURNING id`,
  ).bind(t.name || `禮品卡 ${lastFour(t.barcode1)}`, t.barcode1, t.barcode1_format, t.barcode2, t.barcode2_format, t.face_value, now, t.member_id);
  const stmts = [insert];
  const diff = t.initial_balance === null ? 0 : t.initial_balance - t.face_value;
  if (diff !== 0) {
    stmts.push(db.prepare(
      `INSERT INTO entries (card_id, kind, amount, date, note, created_at, updated_at, member_id)
       VALUES (last_insert_rowid(), 'adjust', ?, ?, '加卡時的餘額', ?, ?, ${MEMBER_OR_NULL})`,
    ).bind(diff, todayTaipei(), now, now, t.member_id));
  }
  const [first] = await db.batch<{ id: number }>(stmts);
  return c.json(await getCard(db, first.results[0].id), 201);
});

cardRoutes.put('/:id{[0-9]+}', async (c) => {
  const id = Number(c.req.param('id'));
  const db = c.env.DB;
  await getCard(db, id);
  const v = validateCardUpdate(await readJson(c));
  if (!v.ok) throw new HttpError(400, v.error);
  await db.prepare('UPDATE cards SET name = ?, archived = ? WHERE id = ?').bind(v.value.name, v.value.archived ? 1 : 0, id).run();
  return c.json(await getCard(db, id));
});

cardRoutes.delete('/:id{[0-9]+}', async (c) => {
  const id = Number(c.req.param('id'));
  const db = c.env.DB;
  await getCard(db, id);
  await db.batch([
    db.prepare('DELETE FROM entries WHERE card_id = ?').bind(id),
    db.prepare('DELETE FROM cards WHERE id = ?').bind(id),
  ]);
  return c.json({ ok: true });
});
