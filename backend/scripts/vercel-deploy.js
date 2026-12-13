const { execSync } = require('node:child_process');

const dbUrl = process.env.DATABASE_URL || '';

if (!dbUrl.startsWith('postgres')) {
  console.log('PostgreSQL DATABASE_URL is not configured; skipping production migrate deploy and seed.');
  process.exit(0);
}

console.log('Running PostgreSQL Prisma migrations (prisma migrate deploy)...');
execSync('npx prisma migrate deploy --schema=prisma/postgresql/schema.prisma', {
  stdio: 'inherit',
  env: process.env,
});

if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
  console.log('Running idempotent production seed...');
  execSync('npx tsx prisma/seed.ts', {
    stdio: 'inherit',
    env: process.env,
  });
} else {
  console.log('ADMIN_EMAIL or ADMIN_PASSWORD not set; skipping admin/event seed.');
}
