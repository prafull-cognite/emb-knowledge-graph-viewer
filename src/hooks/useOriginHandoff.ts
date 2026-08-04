import { useEffect, useRef } from 'react';

import type { DataModelInfo, GraphNode, OriginEntry, ViewDefinition } from '@/lib/graphTypes';
import { resolveOriginProvenance } from '@/lib/landing/originProvenance';

/** Build an origin entry from a landing graph node and known model/view catalog. */
export function landingNodeToOriginEntry(
  node: GraphNode,
  dataModels: DataModelInfo[],
  options?: {
    views?: ViewDefinition[];
    preferModelKey?: string | null;
    preferViewKey?: string | null;
  },
): Omit<OriginEntry, 'timestamp'> {
  const provenance = resolveOriginProvenance(node, dataModels, options);

  return {
    id: node.id,
    space: node.space,
    externalId: node.externalId,
    label: node.label,
    viewTypes: [...node.viewTypes],
    dataModel: provenance.dataModel,
    searchView: provenance.searchView,
  };
}

export function useOriginHandoff(options: {
  initialOrigin: Omit<OriginEntry, 'timestamp'> | null;
  dataModels: DataModelInfo[];
  views: ViewDefinition[];
  isLoadingViews: boolean;
  selectedModel: DataModelInfo | null;
  onRestoreModel: (model: DataModelInfo) => void;
  onApplyOrigin: (entry: OriginEntry) => Promise<void>;
  onHandoffComplete?: () => void;
}): { isHandoffPending: boolean } {
  const appliedRef = useRef(false);
  const entryRef = useRef(options.initialOrigin);

  useEffect(() => {
    entryRef.current = options.initialOrigin;
    if (!options.initialOrigin) {
      appliedRef.current = false;
    }
  }, [options.initialOrigin]);

  useEffect(() => {
    const entry = entryRef.current;
    if (!entry || appliedRef.current) {
      return;
    }

    if (entry.dataModel) {
      const targetModel = options.dataModels.find(
        (model) =>
          model.space === entry.dataModel!.space &&
          model.externalId === entry.dataModel!.externalId &&
          model.version === entry.dataModel!.version,
      );
      if (targetModel && targetModel !== options.selectedModel) {
        options.onRestoreModel(targetModel);
        return;
      }
    }

    if (options.isLoadingViews || options.views.length === 0) {
      return;
    }

    appliedRef.current = true;
    const enriched = landingNodeToOriginEntry(
      {
        id: entry.id,
        space: entry.space,
        externalId: entry.externalId,
        label: entry.label,
        viewTypes: entry.viewTypes ?? [],
        properties: {},
        expanded: false,
        loaderDataModel: entry.dataModel,
        loaderView: entry.searchView,
      },
      options.dataModels,
      { views: options.views },
    );
    const fullEntry: OriginEntry = {
      ...entry,
      ...enriched,
      dataModel: entry.dataModel ?? enriched.dataModel,
      searchView: entry.searchView ?? enriched.searchView,
      timestamp: Date.now(),
    };
    void options.onApplyOrigin(fullEntry).then(() => {
      options.onHandoffComplete?.();
    });
  }, [
    options.initialOrigin,
    options.dataModels,
    options.views,
    options.isLoadingViews,
    options.selectedModel,
    options.onRestoreModel,
    options.onApplyOrigin,
    options.onHandoffComplete,
  ]);

  return {
    isHandoffPending: Boolean(entryRef.current && !appliedRef.current),
  };
}
