import { Hono } from 'hono';
import { authRoutes, requireAuth } from './auth';
import type { AppEnv, Env } from './env';
import { HttpError } from './http';
import { cardRoutes } from './routes/cards';
import { cardEntryRoutes, entryRoutes } from './routes/entries';
import { memberRoutes } from './routes/members';
import { statsRoutes } from './routes/stats';

const app = new Hono<AppEnv>();

app.onError((err, c) => {
  if (err instanceof HttpError) return c.json({ error: err.message, ...err.extra }, err.status);
  console.error(err);
  return c.json({ error: '伺服器發生錯誤' }, 500);
});

app.use('/api/*', requireAuth);
app.route('/api', authRoutes);
app.route('/api/cards/:cardId{[0-9]+}/entries', cardEntryRoutes);
app.route('/api/cards', cardRoutes);
app.route('/api/entries', entryRoutes);
app.route('/api/members', memberRoutes);
app.route('/api/stats', statsRoutes);
app.all('/api/*', (c) => c.json({ error: '找不到此 API' }, 404));
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default { fetch: app.fetch } satisfies ExportedHandler<Env>;
