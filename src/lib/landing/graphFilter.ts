import type { DataModelInfo, GraphNode, ViewDefinition } from '@/lib/graphTypes';

import type { LandingGraphLink } from '@/lib/landing/linkResolver';

export function viewTypeKey(view: { externalId: string; version: string }): string {
  return `${view.externalId}/${view.version}`;
}

export function modelKey(model: DataModelInfo): string {
  return `${model.space}/${model.externalId}/${model.version}`;
}

export function countNodesPerModel(
  nodes: GraphNode[],
  dataModels: DataModelInfo[],
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const model of dataModels) {
    counts.set(modelKey(model), 0);
  }

  for (const node of nodes) {
    for (const model of dataModels) {
      const matchesModel = model.views.some((view) =>
        node.viewTypes.includes(viewTypeKey(view)),
      );
      if (matchesModel) {
        counts.set(modelKey(model), (counts.get(modelKey(model)) ?? 0) + 1);
      }
    }
  }

  return counts;
}

export function countNodesPerView(nodes: GraphNode[], views: ViewDefinition[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const view of views) {
    counts.set(viewTypeKey(view), 0);
  }

  for (const node of nodes) {
    for (const viewType of node.viewTypes) {
      if (counts.has(viewType)) {
        counts.set(viewType, (counts.get(viewType) ?? 0) + 1);
      }
    }
  }

  return counts;
}

export function nodeMatchesModel(node: GraphNode, model: DataModelInfo): boolean {
  return model.views.some((view) => node.viewTypes.includes(viewTypeKey(view)));
}

export function nodeMatchesView(node: GraphNode, view: ViewDefinition): boolean {
  return node.viewTypes.includes(viewTypeKey(view));
}

export function nodeMatchesFilter(
  node: GraphNode,
  filterModel: string | null,
  filterView: string | null,
  dataModels: DataModelInfo[],
  views: ViewDefinition[],
): boolean {
  if (!filterModel && !filterView) {
    return true;
  }

  if (filterView) {
    const view = views.find((item) => viewTypeKey(item) === filterView);
    return view ? nodeMatchesView(node, view) : false;
  }

  if (filterModel) {
    const model = dataModels.find((item) => modelKey(item) === filterModel);
    return model ? nodeMatchesModel(node, model) : false;
  }

  return true;
}

export function isIsolatedNode(nodeId: string, links: LandingGraphLink[]): boolean {
  return !links.some((link) => link.source === nodeId || link.target === nodeId);
}

export function nodeIsVisibleInOverview(
  node: GraphNode,
  options: {
    filterModel: string | null;
    filterView: string | null;
    showIsolatedNodes: boolean;
    dataModels: DataModelInfo[];
    views: ViewDefinition[];
    links: LandingGraphLink[];
  },
): boolean {
  if (!options.showIsolatedNodes && isIsolatedNode(node.id, options.links)) {
    return false;
  }
  return nodeMatchesFilter(
    node,
    options.filterModel,
    options.filterView,
    options.dataModels,
    options.views,
  );
}
