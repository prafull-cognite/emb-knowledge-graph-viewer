import { ChevronLeft, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { DataModelInfo, GraphNode, ViewDefinition } from '@/lib/graphTypes';
import {
  countNodesPerModel,
  countNodesPerView,
  modelKey,
  viewTypeKey,
} from '@/lib/landing/graphFilter';

export function GraphFilterSidebar({
  dataModels,
  nodes,
  filterModel,
  filterView,
  showIsolatedNodes,
  onSelectModel,
  onSelectView,
  onClearFilters,
  onToggleIsolatedNodes,
}: {
  dataModels: DataModelInfo[];
  nodes: GraphNode[];
  filterModel: string | null;
  filterView: string | null;
  showIsolatedNodes: boolean;
  onSelectModel: (modelKey: string | null) => void;
  onSelectView: (viewKey: string | null) => void;
  onClearFilters: () => void;
  onToggleIsolatedNodes: () => void;
}) {
  const modelCounts = countNodesPerModel(nodes, dataModels);
  const selectedModel = dataModels.find((model) => modelKey(model) === filterModel);
  const modelViews: ViewDefinition[] = selectedModel
    ? selectedModel.views.map((view) => ({
        space: view.space,
        externalId: view.externalId,
        version: view.version,
        properties: {},
        implements: [],
        usedFor: 'node' as const,
      }))
    : [];
  const viewCounts = countNodesPerView(nodes, modelViews);
  const filteredCount =
    filterView
      ? (viewCounts.get(filterView) ?? 0)
      : filterModel
        ? (modelCounts.get(filterModel) ?? 0)
        : nodes.length;

  const isFiltered = filterModel !== null;

  return (
    <aside
      className="pointer-events-auto absolute left-4 top-4 z-20 w-56 rounded-lg border border-border bg-card-background shadow-lg"
      data-testid="graph-filter-sidebar"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2">
        <h2 className="text-xs font-semibold text-foreground/70">
          {selectedModel ? (
            <button
              type="button"
              onClick={() => onSelectModel(null)}
              className="inline-flex items-center gap-1 hover:text-foreground"
            >
              <ChevronLeft className="h-3 w-3" />
              {selectedModel.name ?? selectedModel.externalId}
            </button>
          ) : (
            'Filter'
          )}
        </h2>
        {isFiltered ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={onClearFilters}
            aria-label="Clear"
          >
            <X className="h-3 w-3" />
          </Button>
        ) : null}
      </div>

      {/* Count */}
      <div className="border-t border-border/30 px-3 py-1.5">
        <p className="text-[11px] text-foreground/50">
          {filteredCount === 0 ? 'No nodes match' : `${filteredCount} nodes`}
        </p>
      </div>

      {/* Tier 1: Models or Tier 2: Views */}
      <ScrollArea className="h-60">
        <div className="px-1.5 pb-2">
        {selectedModel ? (
          <ul className="space-y-0.5">
            {modelViews.map((view) => {
              const key = viewTypeKey(view);
              const count = viewCounts.get(key) ?? 0;
              const isActive = filterView === key;
              return (
                <li key={key}>
                  <button
                    type="button"
                    className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                      isActive
                        ? 'bg-primary-background/15 font-medium text-foreground'
                        : 'text-foreground/70 hover:bg-foreground/5 hover:text-foreground'
                    }`}
                    onClick={() => onSelectView(isActive ? null : key)}
                  >
                    <span className="truncate">{view.externalId}/{view.version}</span>
                    <span className="ml-2 shrink-0 tabular-nums text-[10px] text-foreground/40">{count}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="space-y-0.5">
            {dataModels.map((model) => {
              const key = modelKey(model);
              const count = modelCounts.get(key) ?? 0;
              const isActive = filterModel === key;
              return (
                <li key={key}>
                  <button
                    type="button"
                    className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                      isActive
                        ? 'bg-primary-background/15 font-medium text-foreground'
                        : 'text-foreground/70 hover:bg-foreground/5 hover:text-foreground'
                    }`}
                    onClick={() => onSelectModel(isActive ? null : key)}
                  >
                    <span className="truncate">{model.name ?? model.externalId}</span>
                    <span className="ml-2 shrink-0 tabular-nums text-[10px] text-foreground/40">{count}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        </div>
      </ScrollArea>

      {/* Isolated nodes toggle */}
      <div className="border-t border-border/30 px-3 py-2">
        <button
          type="button"
          className="w-full text-left text-[11px] text-foreground/60 hover:text-foreground"
          onClick={onToggleIsolatedNodes}
        >
          {showIsolatedNodes ? 'Hide unconnected nodes' : 'Show unconnected nodes'}
        </button>
      </div>
    </aside>
  );
}
