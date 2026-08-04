/**
 * Centralised application configuration.
 *
 * Default values are embedded here. At startup `loadAppConfig()` fetches
 * `public/app_config.json` and deep-merges user overrides on top of defaults.
 * Every consumer imports `appConfig` — a singleton that is populated once
 * the fetch resolves.
 */

// ---------------------------------------------------------------------------
// Type definitions
// ---------------------------------------------------------------------------

export interface AppConfig {
  search: {
    /** Max results shown in search dialog. */
    resultLimit: number;
    /** Default limit passed to `instances.search()`. */
    defaultSearchLimit: number;
  };
  expansion: {
    /** Max nodes per expansion query (per direction). */
    nodeLimit: number;
    /** Max edges per expansion query (per direction). */
    edgeLimit: number;
    /** Max nodes returned by direct relation query. */
    directRelationLimit: number;
    /** Max nodes returned by reverse direct relation query. */
    reverseDirectRelationLimit: number;
    /** Default number of hops for N-hop expansion. */
    defaultHops: number;
    /** Maximum selectable hops. */
    maxHops: number;
  };
  enrich: {
    /** Batch size for `instances/inspect`. */
    inspectBatchSize: number;
    /** Max rounds in batch enrichment loop. */
    maxRounds: number;
    /** Buffer added to enrichment query limit. */
    limitBuffer: number;
  };
  dataModels: {
    /** Limit for `dataModels.list()`. */
    listLimit: number;
  };
  cache: {
    /** React Query default staleTime (ms). */
    defaultStaleTimeMs: number;
    /** React Query default gcTime (ms). */
    defaultGcTimeMs: number;
    /** staleTime for data model list query (ms). */
    dataModelStaleTimeMs: number;
    /** staleTime for view definition query (ms). */
    viewDefinitionStaleTimeMs: number;
  };
  graph: {
    layout: {
      animationDuration: number;
      nodeSpacing: number;
      edgeLength: number;
      maxSimulationTime: number;
      padding: number;
      fitPadding: number;
    };
    zoom: {
      min: number;
      max: number;
      wheelSensitivity: number;
    };
  };
  defaults: {
    /** Whether Inspect & Enrich is ON by default. */
    inspectAndEnrich: boolean;
    /** Default excluded DR properties (CSV string). */
    excludedRelations: string;
  };
  landing: {
    /** Max nodes to render in the overview (FR-010). */
    maxNodes: number | null;
    /** Data models pre-selected on first visit (ISA first). */
    defaultOverviewDataModels: Array<{
      space: string;
      externalId: string;
      version: string;
    }>;
    /** Page size for instances.list during project-wide load. */
    pageSize: number;
    /** Max concurrent CDF requests during project-wide load (FR-028). */
    maxConcurrentRequests: number;
    /** Base delay in ms for exponential backoff on throttled requests. */
    backoffBaseMs: number;
    /** Idle auto-rotation speed in radians per frame (FR-014). */
    idleRotationSpeed: number;
    /** Opacity for dimmed nodes when a filter is active (FR-017). */
    dimmedOpacity: number;
    /** Camera distance below which all node labels are shown (FR-034). */
    labelVisibilityDistance: number;
  };
}

// ---------------------------------------------------------------------------
// Default values (embedded — used when no config file or partial overrides)
// ---------------------------------------------------------------------------

const DEFAULT_CONFIG: AppConfig = {
  search: {
    resultLimit: 30,
    defaultSearchLimit: 50,
  },
  expansion: {
    nodeLimit: 100,
    edgeLimit: 100,
    directRelationLimit: 100,
    reverseDirectRelationLimit: 100,
    defaultHops: 1,
    maxHops: 5,
  },
  enrich: {
    inspectBatchSize: 1000,
    maxRounds: 10,
    limitBuffer: 10,
  },
  dataModels: {
    listLimit: 100,
  },
  cache: {
    defaultStaleTimeMs: 5 * 60 * 1000,
    defaultGcTimeMs: 10 * 60 * 1000,
    dataModelStaleTimeMs: 10 * 60 * 1000,
    viewDefinitionStaleTimeMs: 10 * 60 * 1000,
  },
  graph: {
    layout: {
      animationDuration: 300,
      nodeSpacing: 40,
      edgeLength: 120,
      maxSimulationTime: 2000,
      padding: 40,
      fitPadding: 55,
    },
    zoom: {
      min: 0.1,
      max: 5,
      wheelSensitivity: 0.9,
    },
  },
  defaults: {
    inspectAndEnrich: true,
    excludedRelations:
      "source,assetReference,partReference," +
      "front,back,left,right,top,bottom,object3D," +
      "thumbnail," +
      "model3D,collection360,station360,cadNodes,pointCloudVolumes,revisions,collections," +
      "root,path,assetClass,type," +
      "equipmentType,category,stateSet,equipment,activities",
  },
  landing: {
    maxNodes: 3000,
    defaultOverviewDataModels: [
      {
        space: 'sp_isa_manufacturing',
        externalId: 'ISA_Manufacturing',
        version: 'v1',
      },
      {
        space: 'sp_dm_zydus_pharma',
        externalId: 'ZydusPharmaModel',
        version: 'v2',
      },
    ],
    pageSize: 1000,
    maxConcurrentRequests: 6,
    backoffBaseMs: 500,
    idleRotationSpeed: 0.002,
    dimmedOpacity: 0.15,
    labelVisibilityDistance: 400,
  },
};

// ---------------------------------------------------------------------------
// Deep merge helper
// ---------------------------------------------------------------------------

function deepMerge<T extends Record<string, unknown>>(base: T, overrides: Record<string, unknown>): T {
  const result = { ...base };
  for (const key of Object.keys(overrides)) {
    const baseVal = (base as Record<string, unknown>)[key];
    const overVal = overrides[key];
    if (
      baseVal !== null &&
      overVal !== null &&
      typeof baseVal === "object" &&
      typeof overVal === "object" &&
      !Array.isArray(baseVal) &&
      !Array.isArray(overVal)
    ) {
      (result as Record<string, unknown>)[key] = deepMerge(
        baseVal as Record<string, unknown>,
        overVal as Record<string, unknown>,
      );
    } else if (overVal !== undefined) {
      (result as Record<string, unknown>)[key] = overVal;
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Singleton & loader
// ---------------------------------------------------------------------------

/** The resolved application config. Available synchronously after `loadAppConfig()`. */
export let appConfig: AppConfig = { ...DEFAULT_CONFIG };

/**
 * Fetch `app_config.json` from the public directory and merge with defaults.
 * Call once at startup (before React render). Safe to call multiple times —
 * subsequent calls are no-ops.
 */
let _loaded = false;

export async function loadAppConfig(): Promise<AppConfig> {
  if (_loaded) return appConfig;

  try {
    const base = (import.meta as unknown as { env: { BASE_URL: string } }).env.BASE_URL ?? "/";
    const resp = await fetch(`${base}app_config.json`);
    if (resp.ok) {
      const json = (await resp.json()) as Record<string, unknown>;
      appConfig = deepMerge(DEFAULT_CONFIG as unknown as Record<string, unknown>, json) as unknown as AppConfig;
      console.log("[appConfig] loaded from app_config.json", appConfig);
    } else {
      console.warn(`[appConfig] app_config.json returned ${resp.status}, using defaults`);
    }
  } catch (err) {
    console.warn("[appConfig] failed to load app_config.json, using defaults", err);
  }

  _loaded = true;
  return appConfig;
}
