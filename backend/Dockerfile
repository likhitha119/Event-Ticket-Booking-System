FROM node:22-alpine AS builder

RUN apk add --no-cache openssl
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
COPY tsconfig.json ./
COPY src ./src

RUN npx prisma generate --schema=prisma/schema.postgresql.prisma && npm run build

FROM node:22-alpine

RUN apk add --no-cache openssl
WORKDIR /app

ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev && npm install tsx

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY prisma ./prisma

EXPOSE 5000

CMD ["sh", "-c", "npx prisma db push --schema=prisma/schema.postgresql.prisma && npx tsx prisma/seed.ts && node dist/server.js"]
