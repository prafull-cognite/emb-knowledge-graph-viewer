import type { DataModelInfo } from '@/lib/graphTypes';
export interface OverviewDataModelRef {
  space: string;
  externalId: string;
  version: string;
}

export function overviewDataModelKey(model: OverviewDataModelRef): string {
  return `${model.space}/${model.externalId}/${model.version}`;
}

export function dataModelInfoKey(model: DataModelInfo): string {
  return `${model.space}/${model.externalId}/${model.version}`;
}

/** Keep only configured overview models, in config order (ISA first, then others). */
export function selectOverviewDataModels(
  allModels: DataModelInfo[],
  allowed: OverviewDataModelRef[],
): {
  selected: DataModelInfo[];
  missing: OverviewDataModelRef[];
  excluded: DataModelInfo[];
} {
  const selected: DataModelInfo[] = [];
  const missing: OverviewDataModelRef[] = [];
  const selectedKeys = new Set<string>();

  for (const ref of allowed) {
    const match = allModels.find(
      (model) =>
        model.space === ref.space &&
        model.externalId === ref.externalId &&
        model.version === ref.version,
    );
    if (match) {
      selected.push(match);
      selectedKeys.add(overviewDataModelKey(ref));
    } else {
      missing.push(ref);
    }
  }

  const excluded = allModels.filter(
    (model) => !selectedKeys.has(`${model.space}/${model.externalId}/${model.version}`),
  );

  return { selected, missing, excluded };
}
