import { Logger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';

describe('Health (e2e)', () => {
  let app: INestApplication<App>;

  const get = (path: string) => request(app.getHttpServer()).get(path);
  const stopDatabase = () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    return vi
      .spyOn(app.get(DataSource), 'query')
      .mockRejectedValue(new Error('connect ECONNREFUSED'));
  };

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /api/health/live', () => {
    it('returns 200', async () => {
      const res = await get('/api/health/live').expect(200);

      expect(res.body).toStrictEqual({ status: 'ok' });
    });

    it('stays 200 and skips the database when it is down', async () => {
      const query = stopDatabase();

      await get('/api/health/live').expect(200);

      expect(query).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/health/ready', () => {
    it('returns 200 when the database is up', async () => {
      const res = await get('/api/health/ready').expect(200);

      expect(res.body).toMatchObject({
        status: 'ok',
        details: { database: { status: 'up' } },
      });
    });

    it('returns 503 when the database is down', async () => {
      stopDatabase();

      const res = await get('/api/health/ready').expect(503);

      expect(res.body).toMatchObject({
        status: 'error',
        details: { database: { status: 'down' } },
      });
    });
  });
});
