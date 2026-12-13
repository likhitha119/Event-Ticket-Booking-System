import { PrismaClient } from '@prisma/client';

function buildDatasourceUrl(): string | undefined {
  const rawUrl = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL;
  if (!rawUrl) {
    return undefined;
  }

  if (!rawUrl.startsWith('postgres')) {
    return rawUrl;
  }

  try {
    const parsed = new URL(rawUrl);
    if (!parsed.searchParams.has('sslmode')) {
      parsed.searchParams.set('sslmode', 'require');
    }
    if (!parsed.searchParams.has('connection_limit')) {
      parsed.searchParams.set('connection_limit', '3');
    }
    if (!parsed.searchParams.has('pool_timeout')) {
      parsed.searchParams.set('pool_timeout', '15');
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

const datasourceUrl = buildDatasourceUrl();

const prisma = new PrismaClient(
  datasourceUrl
    ? {
        datasources: {
          db: {
            url: datasourceUrl,
          },
        },
      }
    : undefined,
);

export default prisma;
