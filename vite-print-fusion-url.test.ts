import { describe, expect, it } from 'vitest';

import { buildFusionDevUrl } from './vite-print-fusion-url';

const deployment = {
  org: 'cog-cognite-embedded-pg',
  project: 'hephaestus-forge',
  baseUrl: 'https://westeurope-1.cognitedata.com',
};

describe('buildFusionDevUrl', () => {
  it('should build appsApi URL without double slashes in the path', () => {
    const url = buildFusionDevUrl(
      {
        infra: 'appsApi',
        externalId: 'pg-cdf-graph-data-viewer-flows',
        deployments: [deployment],
      },
      3001,
    );

    expect(url).toBe(
      'https://cog-cognite-embedded-pg.fusion.cognite.com/hephaestus-forge/custom-apps/development/pg-cdf-graph-data-viewer-flows/3001?cluster=westeurope-1.cognitedata.com&workspace=flows',
    );
    expect(url).not.toContain('//custom-apps');
  });

  it('should strip trailing slash from project name', () => {
    const url = buildFusionDevUrl(
      {
        infra: 'appsApi',
        externalId: 'my-app',
        deployments: [{ ...deployment, project: 'hephaestus-forge/' }],
      },
      3002,
    );

    expect(url).toContain('/hephaestus-forge/custom-apps/');
    expect(url).not.toContain('forge//custom');
  });

  it('should return null when deployment is incomplete', () => {
    expect(buildFusionDevUrl({ deployments: [{}] }, 3001)).toBeNull();
    expect(
      buildFusionDevUrl({ infra: 'appsApi', deployments: [deployment] }, 3001),
    ).toBeNull();
  });
});
