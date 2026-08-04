import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { appConfig } from '@/lib/appConfig';
import type { DataModelInfo } from '@/lib/graphTypes';

import { createCdfProjectGraphLoader } from './projectGraphLoader';
import { RateLimitError } from './taskRunner';

function modelA(): DataModelInfo {
  return {
    space: 'dm',
    externalId: 'ModelA',
    version: 'v1',
    views: [{ space: 'dm', externalId: 'Pump', version: 'v1', type: 'view' }],
  };
}

function createMockSdk(options: {
  models?: Array<{
    space: string;
    externalId: string;
    version: string;
    views: Array<{ space: string; externalId: string; version: string }>;
  }>;
  listPages?: Record<string, Array<{ items: unknown[]; nextCursor?: string }>>;
}) {
  const models = options.models ?? [
    {
      space: 'dm',
      externalId: 'ModelA',
      version: 'v1',
      views: [{ space: 'dm', externalId: 'Pump', version: 'v1' }],
    },
  ];

  const listPages = options.listPages ?? {
    'dm/Pump/v1': [
      {
        items: [
          {
            instanceType: 'node',
            space: 'inst',
            externalId: 'p1',
            properties: { dm: { 'Pump/v1': { name: 'Pump 1' } } },
          },
        ],
      },
    ],
  };

  const dataModelsAsync = {
    async *[Symbol.asyncIterator]() {
      for (const model of models) {
        yield {
          space: model.space,
          externalId: model.externalId,
          version: model.version,
          name: model.externalId,
          views: model.views,
        };
      }
    },
  };

  const sdk = {
    project: 'test-project',
    dataModels: {
      list: vi.fn(() => dataModelsAsync),
    },
    instances: {
      list: vi.fn(async (params: { sources: Array<{ source: { externalId: string } }>; cursor?: string }) => {
        const view = params.sources[0]?.source.externalId ?? 'Pump';
        const key = `dm/${view}/v1`;
        const pages = listPages[key] ?? [{ items: [] }];
        const pageIndex = params.cursor ? Number(params.cursor) : 0;
        const page = pages[pageIndex] ?? { items: [] };
        const nextCursor = pageIndex + 1 < pages.length ? String(pageIndex + 1) : undefined;
        return page.nextCursor !== undefined
          ? page
          : { items: page.items, nextCursor };
      }),
    },
  };

  return { sdk };
}

function toDataModelInfo(
  model: {
    space: string;
    externalId: string;
    version: string;
    views: Array<{ space: string; externalId: string; version: string }>;
  },
): DataModelInfo {
  return {
    space: model.space,
    externalId: model.externalId,
    version: model.version,
    views: model.views.map((view) => ({ ...view, type: 'view' as const })),
  };
}

describe('createCdfProjectGraphLoader', () => {
  let originalMaxNodes: number | null;

  beforeEach(() => {
    originalMaxNodes = appConfig.landing.maxNodes;
    appConfig.landing.maxNodes = null;
  });

  afterEach(() => {
    appConfig.landing.maxNodes = originalMaxNodes;
  });

  it('should deduplicate instances across overlapping views', async () => {
    const { sdk } = createMockSdk({
      models: [
        {
          space: 'dm',
          externalId: 'ModelA',
          version: 'v1',
          views: [
            { space: 'dm', externalId: 'Pump', version: 'v1' },
            { space: 'dm', externalId: 'Asset', version: 'v1' },
          ],
        },
      ],
      listPages: {
        'dm/Pump/v1': [
          {
            items: [
              {
                instanceType: 'node',
                space: 'inst',
                externalId: 'shared',
                properties: { dm: { 'Pump/v1': { name: 'Shared' } } },
              },
            ],
          },
        ],
        'dm/Asset/v1': [
          {
            items: [
              {
                instanceType: 'node',
                space: 'inst',
                externalId: 'shared',
                properties: { dm: { 'Asset/v1': { name: 'Shared Asset' } } },
              },
            ],
          },
        ],
      },
    });

    const loader = createCdfProjectGraphLoader(sdk as never, [
      toDataModelInfo({
        space: 'dm',
        externalId: 'ModelA',
        version: 'v1',
        views: [
          { space: 'dm', externalId: 'Pump', version: 'v1' },
          { space: 'dm', externalId: 'Asset', version: 'v1' },
        ],
      }),
    ]);
    const result = await loader.load(() => undefined);

    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0]?.externalId).toBe('shared');
    expect(result.nodes[0]?.loaderDataModel?.externalId).toBe('ModelA');
    expect(result.nodes[0]?.loaderView?.externalId).toBe('Pump');
  });

  it('should report progress and support cancellation retaining partial results', async () => {
    const { sdk } = createMockSdk({
      listPages: {
        'dm/Pump/v1': [
          {
            items: [
              {
                instanceType: 'node',
                space: 'inst',
                externalId: 'n1',
                properties: { dm: { 'Pump/v1': { name: 'One' } } },
              },
            ],
          },
          {
            items: [
              {
                instanceType: 'node',
                space: 'inst',
                externalId: 'n2',
                properties: { dm: { 'Pump/v1': { name: 'Two' } } },
              },
            ],
            nextCursor: undefined,
          },
        ],
      },
    });

    const loader = createCdfProjectGraphLoader(sdk as never, [modelA()]);
    const progress: number[] = [];

    const promise = loader.load((state) => {
      progress.push(state.loadedNodes);
      if (state.loadedNodes >= 1) {
        loader.cancel();
      }
    });

    const result = await promise;
    expect(result.nodes.length).toBeGreaterThanOrEqual(1);
    expect(result.cancelled).toBe(true);
    expect(progress.some((count) => count >= 1)).toBe(true);
  });

  it('should surface per-model failure without discarding successful models', async () => {
    const { sdk } = createMockSdk({
      models: [
        {
          space: 'dm',
          externalId: 'Good',
          version: 'v1',
          views: [{ space: 'dm', externalId: 'Pump', version: 'v1' }],
        },
        {
          space: 'dm',
          externalId: 'Bad',
          version: 'v1',
          views: [{ space: 'dm', externalId: 'Broken', version: 'v1' }],
        },
      ],
      listPages: {
        'dm/Pump/v1': [
          {
            items: [
              {
                instanceType: 'node',
                space: 'inst',
                externalId: 'ok',
                properties: { dm: { 'Pump/v1': { name: 'OK' } } },
              },
            ],
          },
        ],
      },
    });

    vi.mocked(sdk.instances.list).mockImplementation(async (params) => {
      const view = params.sources[0]?.source.externalId;
      if (view === 'Broken') {
        throw new Error('permanent failure');
      }
      return {
        items: [
          {
            instanceType: 'node',
            space: 'inst',
            externalId: 'ok',
            properties: { dm: { 'Pump/v1': { name: 'OK' } } },
          },
        ],
      };
    });

    const models = [
      {
        space: 'dm',
        externalId: 'Good',
        version: 'v1',
        views: [{ space: 'dm', externalId: 'Pump', version: 'v1', type: 'view' as const }],
      },
      {
        space: 'dm',
        externalId: 'Bad',
        version: 'v1',
        views: [{ space: 'dm', externalId: 'Broken', version: 'v1', type: 'view' as const }],
      },
    ];

    const loader = createCdfProjectGraphLoader(sdk as never, models);
    const result = await loader.load(() => undefined);

    expect(result.nodes).toHaveLength(1);
    expect(result.failedModels).toContain('dm:Bad:v1');
  });

  it('should retry throttled list calls through the bounded runner', async () => {
    const { sdk } = createMockSdk({});
    let attempts = 0;
    vi.mocked(sdk.instances.list).mockImplementation(async () => {
      attempts += 1;
      if (attempts < 2) {
        throw new RateLimitError();
      }
      return {
        items: [
          {
            instanceType: 'node',
            space: 'inst',
            externalId: 'n1',
            properties: { dm: { 'Pump/v1': { name: 'One' } } },
          },
        ],
      };
    });

    const loader = createCdfProjectGraphLoader(sdk as never, [modelA()]);
    const result = await loader.load(() => undefined);

    expect(result.nodes).toHaveLength(1);
    expect(attempts).toBe(2);
  });

  it('should only load the models passed to the loader', async () => {
    const { sdk } = createMockSdk({
      models: [
        {
          space: 'dm',
          externalId: 'Good',
          version: 'v1',
          views: [{ space: 'dm', externalId: 'Pump', version: 'v1' }],
        },
        {
          space: 'dm',
          externalId: 'Skipped',
          version: 'v1',
          views: [{ space: 'dm', externalId: 'Other', version: 'v1' }],
        },
      ],
      listPages: {
        'dm/Pump/v1': [
          {
            items: [
              {
                instanceType: 'node',
                space: 'inst',
                externalId: 'ok',
                properties: { dm: { 'Pump/v1': { name: 'OK' } } },
              },
            ],
          },
        ],
        'dm/Other/v1': [
          {
            items: [
              {
                instanceType: 'node',
                space: 'inst',
                externalId: 'skip',
                properties: { dm: { 'Other/v1': { name: 'Skip' } } },
              },
            ],
          },
        ],
      },
    });

    const loader = createCdfProjectGraphLoader(sdk as never, [
      {
        space: 'dm',
        externalId: 'Good',
        version: 'v1',
        views: [{ space: 'dm', externalId: 'Pump', version: 'v1', type: 'view' }],
      },
    ]);
    const result = await loader.load(() => undefined);

    expect(result.nodes).toHaveLength(1);
    expect(result.nodes[0]?.externalId).toBe('ok');
  });

  it('should apply degree cap when configured', async () => {
    appConfig.landing.maxNodes = 1;

    const { sdk } = createMockSdk({
      listPages: {
        'dm/Pump/v1': [
          {
            items: [
              {
                instanceType: 'node',
                space: 'inst',
                externalId: 'hub',
                properties: { dm: { 'Pump/v1': { name: 'Hub' } } },
              },
              {
                instanceType: 'node',
                space: 'inst',
                externalId: 'leaf',
                properties: { dm: { 'Pump/v1': { name: 'Leaf' } } },
              },
            ],
          },
        ],
      },
    });

    const loader = createCdfProjectGraphLoader(sdk as never, [modelA()]);
    const result = await loader.load(() => undefined);

    expect(result.totalNodeCount).toBe(2);
    expect(result.nodes).toHaveLength(1);
    expect(result.degreeCapApplied).toBe(true);
  });
});
