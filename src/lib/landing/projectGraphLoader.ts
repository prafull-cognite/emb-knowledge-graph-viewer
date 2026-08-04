import type { CogniteClient } from '@cognite/sdk';

import { appConfig } from '@/lib/appConfig';
import type { DataModelInfo, GraphNode, ViewReference } from '@/lib/graphTypes';
import { parseSearchResponse } from '@/lib/resultParser';

import { applyDegreeCap } from './degreeCap';
import { resolveLinksFromNodes } from './linkResolver';
import { LandingTaskRunner } from './taskRunner';

export interface ProjectGraphLoadProgress {
  loadedNodes: number;
  completedModels: number;
  totalModels: number;
  failedModels: string[];
  excludedModels: string[];
  cancelled: boolean;
  complete: boolean;
}

export interface ProjectGraphLoadResult {
  nodes: GraphNode[];
  cancelled: boolean;
  failedModels: string[];
  totalNodeCount: number;
  degreeCapApplied: boolean;
}

export interface ProjectGraphLoader {
  load(onProgress: (progress: ProjectGraphLoadProgress) => void): Promise<ProjectGraphLoadResult>;
  cancel(): void;
}

interface ListResponse {
  items: Array<{
    instanceType: 'node';
    space: string;
    externalId: string;
    properties?: Record<string, Record<string, Record<string, unknown>>>;
  }>;
  nextCursor?: string;
}

function mergeNodes(
  target: Map<string, GraphNode>,
  incoming: GraphNode[],
  provenance: { model: DataModelInfo; view: ViewReference },
): void {
  const loaderDataModel = {
    space: provenance.model.space,
    externalId: provenance.model.externalId,
    version: provenance.model.version,
    name: provenance.model.name,
  };
  const loaderView = {
    space: provenance.view.space,
    externalId: provenance.view.externalId,
    version: provenance.view.version,
  };

  for (const node of incoming) {
    const existing = target.get(node.id);
    if (!existing) {
      target.set(node.id, {
        ...node,
        loaderDataModel,
        loaderView,
      });
      continue;
    }
    if (node.viewTypes.length > 0) {
      existing.viewTypes = [...node.viewTypes];
    }
    for (const [key, props] of Object.entries(node.properties)) {
      if (!existing.properties[key]) {
        existing.properties[key] = props;
      } else {
        Object.assign(existing.properties[key], props);
      }
    }
    if (existing.label === existing.externalId && node.label !== node.externalId) {
      existing.label = node.label;
    }
  }
}

function modelKey(model: DataModelInfo): string {
  return `${model.space}:${model.externalId}:${model.version}`;
}

export function createCdfProjectGraphLoader(
  sdk: CogniteClient,
  models: DataModelInfo[],
): ProjectGraphLoader {
  const runner = new LandingTaskRunner({
    maxConcurrent: appConfig.landing.maxConcurrentRequests,
    backoffBaseMs: appConfig.landing.backoffBaseMs,
  });
  let cancelled = false;

  return {
    cancel() {
      cancelled = true;
      runner.cancel();
    },
    async load(onProgress) {
      const nodesMap = new Map<string, GraphNode>();
      const failedModels: string[] = [];
      const maxNodes = appConfig.landing.maxNodes;
      const totalModels = models.length;
      let completedModels = 0;

      const reachedCap = (): boolean =>
        maxNodes !== null && nodesMap.size >= maxNodes;

      const report = (complete = false) => {
        onProgress({
          loadedNodes: nodesMap.size,
          completedModels,
          totalModels,
          failedModels: [...failedModels],
          excludedModels: [],
          cancelled,
          complete,
        });
      };

      report(false);

      for (const model of models) {
        if (cancelled || reachedCap()) {
          break;
        }

        try {
          for (const view of model.views) {
            if (cancelled || reachedCap()) {
              break;
            }

            let cursor: string | undefined;
            do {
              if (cancelled || reachedCap()) {
                break;
              }

              const response = await runner.schedule(async () => {
                const listResponse = await sdk.instances.list({
                  instanceType: 'node',
                  sources: [
                    {
                      source: {
                        type: 'view',
                        space: view.space,
                        externalId: view.externalId,
                        version: view.version,
                      },
                    },
                  ],
                  limit: appConfig.landing.pageSize,
                  cursor,
                });
                return listResponse as ListResponse;
              });

              const parsed = parseSearchResponse({ items: response.items });
              mergeNodes(nodesMap, parsed.nodes, { model, view });
              report(false);
              cursor = response.nextCursor;
            } while (cursor);
          }
        } catch {
          failedModels.push(modelKey(model));
        }

        completedModels += 1;
        report(false);
      }

      report(true);

      const loadedNodes = Array.from(nodesMap.values());
      const loadedLinks = resolveLinksFromNodes(loadedNodes);
      const capped = applyDegreeCap(loadedNodes, loadedLinks, appConfig.landing.maxNodes);

      return {
        nodes: capped.nodes,
        cancelled,
        failedModels,
        totalNodeCount: capped.totalCount,
        degreeCapApplied: capped.capped,
      };
    },
  };
}
