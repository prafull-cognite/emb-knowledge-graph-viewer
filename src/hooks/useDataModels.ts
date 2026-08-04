/**
 * Hook to fetch available CDF Data Models.
 *
 * Uses the Cognite SDK's built-in dataModels.list() method which sends a GET
 * request with query parameters (includeGlobal, inlineViews, limit, cursor).
 */

import { useQuery } from "@tanstack/react-query";
import type { CogniteClient } from "@cognite/sdk";
import type { DataModelInfo, ViewReference } from "@/lib/graphTypes";
import { appConfig } from "@/lib/appConfig";

async function fetchDataModels(sdk: CogniteClient): Promise<DataModelInfo[]> {
  const allItems: DataModelInfo[] = [];

  // Use the SDK's built-in dataModels.list() which handles the correct
  // GET endpoint with query parameters
  const response = sdk.dataModels.list({
    includeGlobal: false,
    limit: appConfig.dataModels.listLimit,
    inlineViews: true,
  });

  // The response is an async iterable (CursorAndAsyncIterator)
  // We can iterate through all pages automatically
  for await (const dm of response) {
    const views: ViewReference[] = (dm.views ?? []).map((v) => ({
      space: v.space,
      externalId: v.externalId,
      version: v.version,
      type: "view" as const,
    }));

    allItems.push({
      space: dm.space,
      externalId: dm.externalId,
      version: dm.version,
      name: dm.name,
      description: dm.description,
      views,
    });
  }

  return allItems;
}

export function useDataModels(sdk: CogniteClient | null) {
  const isReady = !!sdk && !!sdk.project;

  return useQuery({
    queryKey: ["cdf-data-models"],
    queryFn: () => {
      if (!sdk) throw new Error("SDK not available");
      return fetchDataModels(sdk);
    },
    enabled: isReady,
    staleTime: appConfig.cache.dataModelStaleTimeMs,
    retry: 1,
  });
}
