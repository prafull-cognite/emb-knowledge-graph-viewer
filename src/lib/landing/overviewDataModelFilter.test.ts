import { describe, expect, it } from 'vitest';

import type { DataModelInfo } from '@/lib/graphTypes';

import { selectOverviewDataModels } from './overviewDataModelFilter';

const allModels: DataModelInfo[] = [
  {
    space: 'sp_isa_manufacturing',
    externalId: 'ISA_Manufacturing',
    version: 'v1',
    views: [],
  },
  {
    space: 'sp_isa_manufacturing',
    externalId: 'ISA_Manufacturing_SLM',
    version: 'v1',
    views: [],
  },
  {
    space: 'sp_dm_zydus_pharma',
    externalId: 'ZydusPharmaModel',
    version: 'v2',
    views: [],
  },
  {
    space: 'sp_cpv_sol',
    externalId: 'dm_cpv_sol',
    version: 'v1.0.0',
    views: [],
  },
];

describe('selectOverviewDataModels', () => {
  it('should keep only configured models in order', () => {
    const result = selectOverviewDataModels(allModels, [
      { space: 'sp_isa_manufacturing', externalId: 'ISA_Manufacturing', version: 'v1' },
      { space: 'sp_dm_zydus_pharma', externalId: 'ZydusPharmaModel', version: 'v2' },
    ]);

    expect(result.selected.map((model) => model.externalId)).toEqual([
      'ISA_Manufacturing',
      'ZydusPharmaModel',
    ]);
    expect(result.excluded.map((model) => model.externalId)).toEqual([
      'ISA_Manufacturing_SLM',
      'dm_cpv_sol',
    ]);
    expect(result.missing).toEqual([]);
  });

  it('should report configured models that are not in the project', () => {
    const result = selectOverviewDataModels(allModels, [
      { space: 'sp_isa_manufacturing', externalId: 'ISA_Manufacturing', version: 'v1' },
      { space: 'missing', externalId: 'Ghost', version: 'v1' },
    ]);

    expect(result.selected).toHaveLength(1);
    expect(result.missing).toHaveLength(1);
    expect(result.missing[0]?.externalId).toBe('Ghost');
  });
});
