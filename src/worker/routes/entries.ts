import { Hono } from 'hono';
import type { Entry, EntryInput } from '../../shared/types';
import { validateEntryInput } from '../../shared/validate';
import { assertNonNegative, cardEntries, getCard, MEMBER_OR_NULL } from '../db';
import type { AppEnv } from '../env';
import { HttpError, readJson } from '../http';

async function parseInput(c: Parameters<typeof readJson>[0]): Promise<EntryInput> {
  const v = validateEntryInput(await readJson(c));
  if (!v.ok) throw new HttpError(400, v.error);
  return v.value;
}

async function findEntry(db: D1Database, id: number): Promise<Entry> {
  const row = await db.prepare('SELECT * FROM entries WHERE id = ?').bind(id).first<Entry>();
  if (!row) throw new HttpError(404, '找不到這筆紀錄');
  return row;
}

/** 掛在 /api/cards/:cardId/entries */
export const cardEntryRoutes = new Hono<AppEnv>();

cardEntryRoutes.get('/', async (c) => {
  const card = await getCard(c.env.DB, Number(c.req.param('cardId')));
  return c.json(await cardEntries(c.env.DB, card.id));
});

cardEntryRoutes.post('/', async (c) => {
  const db = c.env.DB;
  const card = await getCard(db, Number(c.req.param('cardId')));
  const t = await parseInput(c);
  if (t.client_id) {
    const dup = await db.prepare('SELECT * FROM entries WHERE client_id = ?').bind(t.client_id).first<Entry>();
    if (dup) return c.json(dup, 200);
  }
  if (card.archived) throw new HttpError(400, '這張卡已封存');
  assertNonNegative(card.face_value, [...(await cardEntries(db, card.id)), t], card.balance);
  const now = new Date().toISOString();
  const row = await db.prepare(
    `INSERT INTO entries (card_id, kind, amount, date, note, client_id, created_at, updated_at, member_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ${MEMBER_OR_NULL}) RETURNING *`,
  ).bind(card.id, t.kind, t.amount, t.date, t.note, t.client_id, now, now, t.member_id ?? null).first<Entry>();
  return c.json(row, 201);
});

/** 掛在 /api/entries */
export const entryRoutes = new Hono<AppEnv>();

entryRoutes.put('/:id{[0-9]+}', async (c) => {
  const db = c.env.DB;
  const old = await findEntry(db, Number(c.req.param('id')));
  const t = await parseInput(c);
  const card = await getCard(db, old.card_id);
  const others = (await cardEntries(db, card.id)).filter((e) => e.id !== old.id);
  assertNonNegative(card.face_value, [...others, t], card.balance);
  const row = await db.prepare(
    `UPDATE entries SET kind = ?, amount = ?, date = ?, note = ?, member_id = ${MEMBER_OR_NULL}, updated_at = ? WHERE id = ? RETURNING *`,
  ).bind(t.kind, t.amount, t.date, t.note, t.member_id ?? null, new Date().toISOString(), old.id).first<Entry>();
  return c.json(row);
});

entryRoutes.delete('/:id{[0-9]+}', async (c) => {
  const db = c.env.DB;
  const old = await findEntry(db, Number(c.req.param('id')));
  const card = await getCard(db, old.card_id);
  const others = (await cardEntries(db, card.id)).filter((e) => e.id !== old.id);
  assertNonNegative(card.face_value, others, card.balance);
  await db.prepare('DELETE FROM entries WHERE id = ?').bind(old.id).run();
  return c.json({ ok: true });
});
