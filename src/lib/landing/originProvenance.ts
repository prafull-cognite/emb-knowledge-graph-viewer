import type { DataModelInfo, GraphNode, OriginEntry, ViewDefinition, ViewReference } from '@/lib/graphTypes';

export type OriginProvenance = {
  dataModel?: OriginEntry['dataModel'];
  searchView?: OriginEntry['searchView'];
};

export function viewRefKey(view: { space: string; externalId: string; version: string }): string {
  return `${view.space}/${view.externalId}/${view.version}`;
}

export function viewTypeKey(view: { externalId: string; version: string }): string {
  return `${view.externalId}/${view.version}`;
}

/** Match CDF viewTypes (`externalId/version` or `space/externalId/version`) to a view ref. */
export function viewRefMatchesType(
  view: { space: string; externalId: string; version: string },
  viewType: string,
): boolean {
  const typeKey = viewTypeKey(view);
  const fullKey = viewRefKey(view);
  return viewType === typeKey || viewType === fullKey || viewType.endsWith(`/${typeKey}`);
}

export function findViewInCatalog(
  viewRef: ViewReference,
  views: ViewDefinition[],
): ViewDefinition | undefined {
  return views.find(
    (view) =>
      view.space === viewRef.space &&
      view.externalId === viewRef.externalId &&
      view.version === viewRef.version,
  );
}

export function dataModelForViewRef(
  dataModels: DataModelInfo[],
  viewRef: ViewReference,
): DataModelInfo | undefined {
  return dataModels.find((model) =>
    model.views.some(
      (view) =>
        view.space === viewRef.space &&
        view.externalId === viewRef.externalId &&
        view.version === viewRef.version,
    ),
  );
}

export function provenanceFromModelKey(
  dataModels: DataModelInfo[],
  modelKey: string,
  viewKey?: string | null,
): OriginProvenance {
  const model = dataModels.find(
    (item) => viewRefKey(item) === modelKey || `${item.space}/${item.externalId}/${item.version}` === modelKey,
  );
  if (!model) {
    return {};
  }

  const dataModel: OriginEntry['dataModel'] = {
    space: model.space,
    externalId: model.externalId,
    version: model.version,
    name: model.name,
  };

  if (viewKey) {
    const viewRef = model.views.find((view) => viewRefKey(view) === viewKey);
    if (viewRef) {
      return {
        dataModel,
        searchView: {
          space: viewRef.space,
          externalId: viewRef.externalId,
          version: viewRef.version,
        },
      };
    }
  }

  return { dataModel };
}

/** Resolve model + view for overview → explorer handoff. */
export function resolveOriginProvenance(
  node: GraphNode,
  dataModels: DataModelInfo[],
  options?: {
    views?: ViewDefinition[];
    preferModelKey?: string | null;
    preferViewKey?: string | null;
  },
): OriginProvenance {
  if (node.loaderDataModel && node.loaderView) {
    return {
      dataModel: node.loaderDataModel,
      searchView: node.loaderView,
    };
  }

  if (options?.preferModelKey) {
    const preferred = provenanceFromModelKey(
      dataModels,
      options.preferModelKey,
      options.preferViewKey,
    );
    if (preferred.dataModel) {
      if (preferred.searchView) {
        return preferred;
      }
      const viewFromNode = pickViewForModel(node, dataModels, preferred.dataModel, options.views);
      if (viewFromNode) {
        return { dataModel: preferred.dataModel, searchView: viewFromNode };
      }
      return preferred;
    }
  }

  const catalogViews = options?.views ?? [];
  for (const viewType of node.viewTypes) {
    const match = catalogViews.find((view) => viewRefMatchesType(view, viewType));
    if (match) {
      const model = dataModelForViewRef(dataModels, match);
      if (model) {
        return {
          dataModel: {
            space: model.space,
            externalId: model.externalId,
            version: model.version,
            name: model.name,
          },
          searchView: {
            space: match.space,
            externalId: match.externalId,
            version: match.version,
            name: match.name,
          },
        };
      }
    }
  }

  for (const viewType of node.viewTypes) {
    for (const model of dataModels) {
      const viewRef = model.views.find((view) => viewRefMatchesType(view, viewType));
      if (viewRef) {
        return {
          dataModel: {
            space: model.space,
            externalId: model.externalId,
            version: model.version,
            name: model.name,
          },
          searchView: {
            space: viewRef.space,
            externalId: viewRef.externalId,
            version: viewRef.version,
          },
        };
      }
    }
  }

  return {};
}

function pickViewForModel(
  node: GraphNode,
  dataModels: DataModelInfo[],
  dataModel: OriginEntry['dataModel'],
  views?: ViewDefinition[],
): OriginEntry['searchView'] | undefined {
  if (!dataModel) {
    return undefined;
  }

  const model = dataModels.find(
    (item) =>
      item.space === dataModel.space &&
      item.externalId === dataModel.externalId &&
      item.version === dataModel.version,
  );
  if (!model) {
    return undefined;
  }

  if (views) {
    for (const viewType of node.viewTypes) {
      const match = views.find(
        (view) =>
          viewRefMatchesType(view, viewType) &&
          model.views.some(
            (ref) =>
              ref.space === view.space &&
              ref.externalId === view.externalId &&
              ref.version === view.version,
          ),
      );
      if (match) {
        return {
          space: match.space,
          externalId: match.externalId,
          version: match.version,
          name: match.name,
        };
      }
    }
  }

  for (const viewType of node.viewTypes) {
    const viewRef = model.views.find((view) => viewRefMatchesType(view, viewType));
    if (viewRef) {
      return {
        space: viewRef.space,
        externalId: viewRef.externalId,
        version: viewRef.version,
      };
    }
  }

  const first = model.views[0];
  if (!first) {
    return undefined;
  }
  return {
    space: first.space,
    externalId: first.externalId,
    version: first.version,
  };
}
