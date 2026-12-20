import { Hono } from 'hono';
import type { Member } from '../../shared/types';
import { validateMemberName } from '../../shared/validate';
import type { AppEnv } from '../env';
import { HttpError, readJson } from '../http';

export const memberRoutes = new Hono<AppEnv>();

async function findMember(db: D1Database, id: number): Promise<Member> {
  const row = await db.prepare('SELECT * FROM members WHERE id = ?').bind(id).first<Member>();
  if (!row) throw new HttpError(404, '找不到這位使用者');
  return row;
}

async function parseName(c: Parameters<typeof readJson>[0], db: D1Database, exceptId: number | null): Promise<string> {
  const v = validateMemberName(await readJson(c));
  if (!v.ok) throw new HttpError(400, v.error);
  const dup = await db.prepare('SELECT id FROM members WHERE name = ? AND id IS NOT ?').bind(v.value, exceptId).first();
  if (dup) throw new HttpError(409, '已經有這個名字了');
  return v.value;
}

memberRoutes.get('/', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM members ORDER BY id').all<Member>();
  return c.json(results);
});

memberRoutes.post('/', async (c) => {
  const db = c.env.DB;
  const name = await parseName(c, db, null);
  const row = await db.prepare('INSERT INTO members (name, created_at) VALUES (?, ?) RETURNING *')
    .bind(name, new Date().toISOString()).first<Member>();
  return c.json(row, 201);
});

memberRoutes.put('/:id{[0-9]+}', async (c) => {
  const db = c.env.DB;
  const old = await findMember(db, Number(c.req.param('id')));
  const name = await parseName(c, db, old.id);
  return c.json(await db.prepare('UPDATE members SET name = ? WHERE id = ? RETURNING *').bind(name, old.id).first<Member>());
});

/** 刪除使用者：他加的卡和用的紀錄都保留，改成未指定。 */
memberRoutes.delete('/:id{[0-9]+}', async (c) => {
  const db = c.env.DB;
  const { id } = await findMember(db, Number(c.req.param('id')));
  await db.batch([
    db.prepare('UPDATE cards SET member_id = NULL WHERE member_id = ?').bind(id),
    db.prepare('UPDATE entries SET member_id = NULL WHERE member_id = ?').bind(id),
    db.prepare('DELETE FROM members WHERE id = ?').bind(id),
  ]);
  return c.json({ ok: true });
});
