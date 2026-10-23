/**
 * Copyright (c) 2026, Salesforce, Inc.
 * All rights reserved.
 * Licensed under the BSD 3-Clause license.
 * For full license text, see LICENSE.txt file in the repo root or https://opensource.org/licenses/BSD-3-Clause
 **/

/**
 * Prepares everything the VS Code lane needs, once per run: downloads VS Code,
 * installs the extensions into an isolated dir, and lays out the workspace.
 * `@vscode/test-electron` is used only for the download and for locating the
 * CLI; Playwright drives the app (support/vscode.ts).
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import path from 'node:path';
import {
  downloadAndUnzipVSCode,
  resolveCliArgsFromVSCodeExecutablePath,
} from '@vscode/test-electron';
import { SFDX_PROJECT_ROOT } from '../../shared/test-data/fixtures.js';
import {
  CORE_EXTENSION_ID,
  SERVICES_EXTENSION_ID,
  VISUALIZER_EXTENSION_ID,
  cleanEnv,
  type VSCodeState,
} from './state.js';
import { RUN_DIR_PREFIX } from './socket-path.js';
import {
  coreExtensionSpec,
  requestedServicesExtVersion,
  requestedVSCodeVersion,
  servicesExtensionSpec,
} from './versions.js';
import { cleanWorkDir, prepareWorkDir, vscodeDownloadDir } from './workdir.js';

/** Local CLI state in the fixture project; never part of the workspace copy. */
const SKIP_IN_COPY = new Set(['.sfdx', '.sf', 'node_modules']);

/** The VSIX under test: `E2E_VSIX`, which must point at a built `.vsix`. */
export function requireVsix(): string {
  const vsix = process.env.E2E_VSIX;
  if (!vsix) {
    throw new Error(
      "E2E_VSIX is not set. Point it at a Metadata Visualizer .vsix built with this checkout's plugins, " +
        'e.g. E2E_VSIX=/path/to/salesforcedx-metadata-visualizer-vscode-1.4.0.vsix npm run test:e2e:vscode. ' +
        'CI builds it in .github/workflows/vscodeE2E.yml.'
    );
  }
  const resolved = path.resolve(vsix);
  if (!existsSync(resolved) || !resolved.endsWith('.vsix')) {
    throw new Error(`E2E_VSIX does not point at an existing .vsix file: ${resolved}`);
  }
  return resolved;
}

/** Run the VS Code CLI with the isolated dirs; throws with its output on failure. */
function runCli(
  executablePath: string,
  root: string,
  extensionsDir: string,
  args: string[]
): string {
  // The helper also adds its own `--extensions-dir`/`--user-data-dir`; ours replace them.
  const [cli, ...cliArgs] = resolveCliArgsFromVSCodeExecutablePath(executablePath).filter(
    (arg) => !/^--(extensions-dir|user-data-dir)=/.test(arg)
  );
  const result = spawnSync(
    cli,
    [
      ...cliArgs,
      '--extensions-dir',
      extensionsDir,
      '--user-data-dir',
      path.join(root, 'cli-user-data'),
      ...args,
    ],
    { encoding: 'utf8', env: cleanEnv(), timeout: 5 * 60_000, shell: process.platform === 'win32' }
  );
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  if (result.error || result.status !== 0) {
    throw new Error(
      `VS Code CLI failed (${args.join(' ')}): ${result.error?.message ?? `exit ${result.status}`}\n${output}`
    );
  }
  return output;
}

function installExtension(executablePath: string, root: string, dir: string, ext: string): void {
  const output = runCli(executablePath, root, dir, ['--install-extension', ext, '--force']);
  console.log(`[vscode-e2e] installed ${path.basename(ext)}\n${output.trim()}`);
}

/**
 * VS Code and the core extensions are unpinned by default: `stable` and the
 * marketplace's latest, so the lane (PR checks) also catches a break from a new
 * release. The release gate pins them (`E2E_VSCODE_VERSION`,
 * `E2E_CORE_EXT_VERSION`, `E2E_SERVICES_EXT_VERSION`; see releasePackage.yml). A red unpinned run can come
 * from an upgrade, not from a change here. So record what ran: a log line
 * always, and the job's step summary in CI.
 */
function recordVersions(codeVersion: string, installed: string): void {
  const [version = 'unknown', commit = 'unknown', arch = 'unknown'] = codeVersion
    .trim()
    .split(/\r?\n/);
  const extensions = installed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  console.log(`[vscode-e2e] VS Code ${version} (${commit}, ${arch})`);
  console.log(`[vscode-e2e] extensions: ${extensions.join(', ')}`);

  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) {
    appendFileSync(
      summary,
      [
        '### VS Code e2e: versions under test',
        '',
        `- VS Code \`${version}\` (\`${commit}\`, ${arch}), requested \`${requestedVSCodeVersion()}\``,
        ...extensions.map((line) => `- \`${line}\``),
        '',
      ].join('\n')
    );
  }
}

export async function prepareVSCode(): Promise<VSCodeState> {
  const vsix = requireVsix();
  // Everything generated lives outside the repo (see workdir.ts).
  const root = mkdtempSync(path.join(prepareWorkDir(), RUN_DIR_PREFIX));

  try {
    const executablePath = await downloadAndUnzipVSCode({
      version: requestedVSCodeVersion(),
      cachePath: vscodeDownloadDir(),
    });
    console.log(`[vscode-e2e] VS Code: ${executablePath}`);

    // Real core extension first (the visualizer depends on it), then the VSIX.
    // A pinned services extension goes before core: core depends on it and
    // would otherwise install the latest.
    const extensionsDir = path.join(root, 'extensions');
    mkdirSync(extensionsDir, { recursive: true });
    const requiredIds = [CORE_EXTENSION_ID, VISUALIZER_EXTENSION_ID];
    if (requestedServicesExtVersion()) {
      installExtension(
        executablePath,
        root,
        extensionsDir,
        servicesExtensionSpec(SERVICES_EXTENSION_ID)
      );
      requiredIds.push(SERVICES_EXTENSION_ID);
    }
    installExtension(executablePath, root, extensionsDir, coreExtensionSpec(CORE_EXTENSION_ID));
    installExtension(executablePath, root, extensionsDir, vsix);
    const installed = runCli(executablePath, root, extensionsDir, [
      '--list-extensions',
      '--show-versions',
    ]);
    // `--show-versions` prints `<id>@<version>`, one per line: match the id exactly.
    const installedIds = installed
      .split(/\r?\n/)
      .map((line) => line.trim().split('@')[0]?.toLowerCase());
    for (const id of requiredIds) {
      if (!installedIds.includes(id)) {
        throw new Error(`${id} is not installed after setup. Installed:\n${installed}`);
      }
    }
    recordVersions(runCli(executablePath, root, extensionsDir, ['--version']), installed);

    // The workspace is a copy of the fixture SFDX project, as is: its own
    // `sfdx-project.json` (the visualizer and the core extension activate on it)
    // and `force-app/main/default/...`. It lives under the work dir.
    const workspaceDir = path.join(root, 'workspace');
    cpSync(SFDX_PROJECT_ROOT, workspaceDir, {
      recursive: true,
      filter: (src) => !SKIP_IN_COPY.has(path.basename(src)),
    });

    return { executablePath, extensionsDir, workspaceDir, root };
  } catch (error) {
    cleanWorkDir();
    throw error;
  }
}
