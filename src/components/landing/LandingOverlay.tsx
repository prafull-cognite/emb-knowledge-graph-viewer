import { Check, ChevronRight } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { DataModelInfo } from '@/lib/graphTypes';
import { dataModelInfoKey } from '@/lib/landing/overviewDataModelFilter';

export function LandingOverlay({
  revealed,
  canReveal,
  nodeCount,
  maxNodes,
  totalNodeCount,
  degreeCapApplied,
  isLoading,
  isLoadingModels = false,
  loadError,
  atNodeCap,
  dataModels,
  selectedModelKeys,
  onToggleModel,
  onReveal,
  onOpen2DViewer,
}: {
  revealed: boolean;
  canReveal: boolean;
  nodeCount: number;
  maxNodes: number | null;
  totalNodeCount?: number | null;
  degreeCapApplied?: boolean;
  isLoading: boolean;
  isLoadingModels?: boolean;
  loadError: string | null;
  atNodeCap: boolean;
  dataModels: DataModelInfo[];
  selectedModelKeys: string[];
  onToggleModel: (modelKey: string) => void;
  onReveal: () => void;
  onOpen2DViewer: () => void;
}) {
  const [minimized, setMinimized] = useState(false);

  if (revealed) {
    return null;
  }

  const selectedCount = selectedModelKeys.length;
  const hasSelection = selectedCount > 0;
  const progressPercent =
    maxNodes && maxNodes > 0 ? Math.min(100, Math.round((nodeCount / maxNodes) * 100)) : null;

  if (minimized) {
    return (
      <div className="pointer-events-none absolute inset-0 z-10 flex items-start justify-end">
        <div className="pointer-events-auto m-6 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMinimized(false)}
            className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white/70 hover:bg-white/15 hover:text-white"
            aria-label="Expand panel"
          >
            <ChevronRight className="h-3.5 w-3.5" />
            Graph Viewer
          </button>
          <button
            type="button"
            onClick={onOpen2DViewer}
            className="rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white/70 hover:bg-white/15 hover:text-white"
          >
            Open 2D viewer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 flex items-center"
      data-testid="landing-overlay"
    >
      {/* Left: hero text */}
      <div className="flex flex-1 flex-col justify-center px-16 lg:px-24">
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-white/30">
          Cognite Data Fusion
        </p>
        <h1 className="mt-3 text-[3.25rem] font-bold leading-[1.08] tracking-tight text-white">
          Graph Viewer
        </h1>
        <p className="mt-5 max-w-[260px] text-sm leading-relaxed text-white/40">
          Explore every asset, relationship, and connection across your data models in one interactive view.
        </p>
      </div>

      {/* Right: selection card */}
      <div className="pointer-events-auto flex w-[380px] shrink-0 flex-col pr-12 lg:pr-16">
        <div className="overflow-hidden rounded-xl border border-white/10 bg-card-background shadow-2xl">
          {/* Card header */}
          <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
            <span className="text-sm font-medium text-foreground">Select data models</span>
            <button
              type="button"
              onClick={() => setMinimized(true)}
              className="rounded p-1 text-foreground/40 hover:bg-muted-background hover:text-foreground/70"
              aria-label="Minimize"
              title="Minimize"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="2" y1="7" x2="12" y2="7" />
              </svg>
            </button>
          </div>

          {/* Model list */}
          <div className="px-0 py-1">
            {isLoadingModels ? (
              <div className="flex items-center gap-2 px-5 py-4 text-xs text-foreground/50">
                <span className="inline-block h-3 w-3 animate-spin rounded-full border-[1.5px] border-foreground/30 border-t-transparent" />
                Loading data models...
              </div>
            ) : dataModels.length === 0 ? (
              <p className="px-5 py-4 text-xs text-foreground/50">No data models found in this project.</p>
            ) : (
              <ScrollArea className="h-56">
                <ul
                  role="group"
                  aria-label="Data models"
                >
                {dataModels.map((model, i) => {
                  const key = dataModelInfoKey(model);
                  const checked = selectedModelKeys.includes(key);
                  const disableAdd = !checked && atNodeCap;
                  return (
                    <li key={key} className={i > 0 ? 'border-t border-border/40' : ''}>
                      <button
                        type="button"
                        aria-pressed={checked}
                        disabled={isLoading || disableAdd}
                        onClick={() => onToggleModel(key)}
                        title={`${model.space} / v${model.version}`}
                        className={`flex w-full items-center gap-3 px-5 py-2.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                          checked
                            ? 'bg-primary-background/10 text-foreground'
                            : 'text-foreground/60 hover:bg-muted-background hover:text-foreground'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                            checked
                              ? 'border-primary-background bg-primary-background'
                              : 'border-foreground/30 bg-transparent'
                          }`}
                        >
                          {checked && <Check className="h-2.5 w-2.5 text-foreground-on-primary" />}
                        </span>
                        <span className="truncate text-left">{model.name ?? model.externalId}</span>
                      </button>
                    </li>
                  );
                })}
                </ul>
              </ScrollArea>
            )}
          </div>

          {atNodeCap ? (
            <div className="border-t border-border/40 px-5 py-2">
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Limit reached — deselect a model to add another.
              </p>
            </div>
          ) : null}

          {/* Progress */}
          {hasSelection ? (
            <div className="border-t border-border/40 px-5 py-3">
              <p className="text-xs text-foreground/50" data-testid="landing-node-count">
                {isLoading ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 animate-spin rounded-full border-[1.5px] border-foreground/30 border-t-transparent" />
                    Mapping {nodeCount} nodes{maxNodes ? ` of ${maxNodes}` : ''}...
                  </span>
                ) : (
                  <span>{nodeCount} nodes loaded{maxNodes ? ` of ${maxNodes}` : ''}</span>
                )}
              </p>
              {progressPercent !== null ? (
                <div
                  className="mt-2 h-[3px] w-full overflow-hidden rounded-full bg-foreground/10"
                  role="progressbar"
                  aria-valuenow={progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Nodes loaded"
                >
                  <div
                    className="h-full rounded-full bg-primary-background/80 transition-[width] duration-500 ease-out"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              ) : null}
              {degreeCapApplied && totalNodeCount != null ? (
                <p className="mt-1 text-[11px] text-foreground/40">
                  Showing {nodeCount} most connected of {totalNodeCount}
                </p>
              ) : null}
            </div>
          ) : null}

          {loadError ? (
            <div className="border-t border-border/40 px-5 py-3">
              <p className="text-xs text-amber-600 dark:text-amber-400">{loadError}</p>
            </div>
          ) : null}

          {/* CTA */}
          <div className="border-t border-border/60 px-5 py-4">
            {!hasSelection ? (
              <p className="mb-3 text-xs text-foreground/40">
                Pick one or more data models above to begin.
              </p>
            ) : null}
            <Button className="w-full" size="lg" disabled={!canReveal} onClick={onReveal}>
              {isLoading ? 'Loading...' : 'See the knowledge graph'}
            </Button>
            <Button className="mt-2 w-full" variant="outline" size="lg" onClick={onOpen2DViewer}>
              Open 2D viewer
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
