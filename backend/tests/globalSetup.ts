import { execSync } from 'node:child_process';
import path from 'node:path';
import dotenv from 'dotenv';

export function setup() {
  dotenv.config({ path: path.resolve(__dirname, '../.env') });
  execSync('npx prisma db push --skip-generate', {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: 'file:./test.db' },
    stdio: 'ignore',
  });
}
