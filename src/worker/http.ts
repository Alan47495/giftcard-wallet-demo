import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export class HttpError extends Error {
  constructor(public status: ContentfulStatusCode, message: string, public extra: Record<string, unknown> = {}) {
    super(message);
  }
}

export async function readJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    throw new HttpError(400, '請求格式錯誤');
  }
}
