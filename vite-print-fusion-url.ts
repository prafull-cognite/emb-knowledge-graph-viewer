import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import type { Plugin, ViteDevServer } from 'vite';

type AppJsonDeployment = {
  org?: string;
  project?: string;
  baseUrl?: string;
};

type AppJson = {
  infra?: string;
  externalId?: string;
  deployments?: AppJsonDeployment[];
};

/** Build the Fusion dev URL from app.json and the local Vite port. */
export function buildFusionDevUrl(appJson: AppJson, port: number): string | null {
  const deployment = appJson.deployments?.[0];
  const org = deployment?.org;
  const project = deployment?.project?.replace(/\/+$/, '');
  const baseUrl = deployment?.baseUrl;
  const cluster = baseUrl?.split('//')[1];

  if (!org || !project || !cluster) {
    return null;
  }

  if (appJson.infra === 'appsApi') {
    if (!appJson.externalId) {
      return null;
    }
    const segments = [
      project,
      'custom-apps',
      'development',
      appJson.externalId,
      String(port),
    ];
    return `https://${org}.fusion.cognite.com/${segments.join('/')}?cluster=${cluster}&workspace=flows`;
  }

  const segments = [project, 'streamlit-apps', 'dune', 'development', String(port)];
  return `https://${org}.fusion.cognite.com/${segments.join('/')}?cluster=${cluster}&workspace=flows`;
}

/** Open a URL in the default browser without the broken `open` npm package on Windows/Git Bash. */
export function openBrowserUrl(url: string): void {
  if (process.platform === 'win32') {
    // `start "" <url>` — empty title avoids cmd treating the URL as a window title.
    execFile('cmd.exe', ['/c', 'start', '', url], { windowsHide: true });
    return;
  }

  const opener = process.platform === 'darwin' ? 'open' : 'xdg-open';
  execFile(opener, [url]);
}

function readFusionDevUrl(server: ViteDevServer): string | null {
  const address = server.httpServer?.address();
  const port = address && typeof address === 'object' ? address.port : 3001;
  const appJsonPath = path.join(process.cwd(), 'app.json');

  if (!fs.existsSync(appJsonPath)) {
    return null;
  }

  try {
    const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf-8')) as AppJson;
    return buildFusionDevUrl(appJson, port);
  } catch {
    return null;
  }
}

/**
 * Prints and opens the Fusion dev URL when Vite starts.
 * Replaces fusionOpenPlugin — the `open` package breaks on Windows/Git Bash
 * ("Windows cannot find '\https://...'").
 */
export function printFusionUrlPlugin(options?: { openBrowser?: boolean }): Plugin {
  const openBrowser = options?.openBrowser ?? true;

  return {
    name: 'print-fusion-url',
    configureServer(server) {
      server.printUrls = () => {
        const fusionUrl = readFusionDevUrl(server);

        if (!fusionUrl) {
          server.config.logger.warn('  ➜  No app.json found — cannot determine Fusion URL');
          return;
        }

        server.config.logger.info(`  ➜  Fusion: ${fusionUrl}`);
      };

      if (openBrowser) {
        server.httpServer?.once('listening', () => {
          const fusionUrl = readFusionDevUrl(server);
          if (fusionUrl) {
            openBrowserUrl(fusionUrl);
          }
        });
      }
    },
  };
}
