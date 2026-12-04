import { Logger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';

describe('Debug error route, DEBUG_ERROR_ROUTE=true (e2e)', () => {
  let app: INestApplication<App>;
  let logError: ReturnType<typeof vi.spyOn>;

  beforeAll(async () => {
    // ConditionalModule reads the flag when AppModule is imported, so set it first.
    vi.stubEnv('DEBUG_ERROR_ROUTE', 'true');
    const { AppModule } = await import('./../src/app.module.js');
    const { configureApp } = await import('./../src/app.setup.js');

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  beforeEach(() => {
    logError = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('answers a generic 500 without the error details', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/debug/error')
      .expect(500);

    expect(res.body).toStrictEqual({
      statusCode: 500,
      message: 'Internal server error',
    });
  });

  it('logs the error with its stack on the server side', async () => {
    await request(app.getHttpServer()).get('/api/debug/error').expect(500);

    const loggedErrors = logError.mock.calls
      .flat()
      .filter((arg): arg is Error => arg instanceof Error);
    expect(loggedErrors.map((error) => error.message)).toContain(
      'Deliberate error to test monitoring and alerts',
    );
  });
});
