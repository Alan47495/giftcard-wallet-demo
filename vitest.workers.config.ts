import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { defineWorkersConfig, readD1Migrations } from '@cloudflare/vitest-pool-workers/config';

export default defineWorkersConfig(async () => {
  mkdirSync('dist', { recursive: true }); // wrangler.toml 的 assets 目錄必須存在
  const migrations = await readD1Migrations(path.resolve('migrations'));
  return {
    test: {
      include: ['test/**/*.test.ts'],
      setupFiles: ['./test/apply-migrations.ts'],
      poolOptions: {
        workers: {
          singleWorker: true,
          wrangler: { configPath: './wrangler.toml' },
          miniflare: {
            bindings: { TEST_MIGRATIONS: migrations, APP_PASSWORD: 'test-pass', SESSION_SECRET: 'test-secret' },
          },
        },
      },
    },
  };
});
