import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('appConfig landing section', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: false,
          status: 404,
        }),
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should apply landing defaults when no config file is present', async () => {
    const { loadAppConfig } = await import('./appConfig');

    const config = await loadAppConfig();

    expect(config.landing.maxNodes).toBe(3000);
    expect(config.landing.defaultOverviewDataModels).toEqual([
      {
        space: 'sp_isa_manufacturing',
        externalId: 'ISA_Manufacturing',
        version: 'v1',
      },
      {
        space: 'sp_dm_zydus_pharma',
        externalId: 'ZydusPharmaModel',
        version: 'v2',
      },
    ]);
    expect(config.landing.pageSize).toBe(1000);
    expect(config.landing.maxConcurrentRequests).toBe(6);
    expect(config.landing.backoffBaseMs).toBe(500);
    expect(config.landing.idleRotationSpeed).toBe(0.002);
    expect(config.landing.dimmedOpacity).toBe(0.15);
    expect(config.landing.labelVisibilityDistance).toBe(400);
  });

  it('should deep-merge landing overrides from app_config.json', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              landing: {
                maxNodes: 5000,
                maxConcurrentRequests: 4,
                dimmedOpacity: 0.2,
              },
            }),
        }),
      ),
    );

    const { loadAppConfig } = await import('./appConfig');

    const config = await loadAppConfig();

    expect(config.landing.maxNodes).toBe(5000);
    expect(config.landing.maxConcurrentRequests).toBe(4);
    expect(config.landing.dimmedOpacity).toBe(0.2);
    expect(config.landing.pageSize).toBe(1000);
    expect(config.landing.backoffBaseMs).toBe(500);
  });
});
