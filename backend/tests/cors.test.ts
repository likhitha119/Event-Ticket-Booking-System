import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { PrismaClient } from '@prisma/client';
import app from '../src/app';

const prisma = new PrismaClient();

describe('CORS Handling', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows local Vite fallback origins like http://localhost:5174 on POST /api/auth/register', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Origin', 'http://localhost:5174')
      .send({
        name: 'Local Vite User',
        email: 'vite5174@example.com',
        password: 'Password123!',
      });

    expect(res.status).toBe(201);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5174');
  });

  it('rejects untrusted external origins with 403 instead of 500', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .set('Origin', 'https://untrusted.example.com')
      .send({
        name: 'External User',
        email: 'ext@example.com',
        password: 'Password123!',
      });

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/cors/i);
  });
});
