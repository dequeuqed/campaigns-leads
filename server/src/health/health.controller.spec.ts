import { Test } from '@nestjs/testing';
import {
  HealthCheckService,
  TypeOrmHealthIndicator,
  type HealthIndicatorFunction,
} from '@nestjs/terminus';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  let controller: HealthController;
  const check = vi.fn();
  const pingCheck = vi.fn();

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: HealthCheckService, useValue: { check } },
        { provide: TypeOrmHealthIndicator, useValue: { pingCheck } },
      ],
    }).compile();
    controller = moduleRef.get(HealthController);
  });

  it('reports liveness without touching any dependency', () => {
    expect(controller.live()).toStrictEqual({ status: 'ok' });
    expect(check).not.toHaveBeenCalled();
    expect(pingCheck).not.toHaveBeenCalled();
  });

  it('checks the database for readiness with a timeout', async () => {
    const withTimeout = vi.fn();
    pingCheck.mockReturnValue({ withTimeout });
    check.mockImplementation(async (indicators: HealthIndicatorFunction[]) => {
      await Promise.all(indicators.map((indicator) => indicator()));
      return { status: 'ok' };
    });

    await expect(controller.ready()).resolves.toStrictEqual({ status: 'ok' });
    expect(pingCheck).toHaveBeenCalledExactlyOnceWith('database');
    expect(withTimeout).toHaveBeenCalledExactlyOnceWith(1500);
  });
});
