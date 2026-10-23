# Debugging VS Code E2E Tests

For the Playwright + Electron lane in `platforms/e2e/electron/`. How to run it
is in [E2E_TESTING.md](E2E_TESTING.md).

All commands need `E2E_VSIX=<path to .vsix>`. Below, `CFG` means
`--config platforms/e2e/electron/playwright.config.ts`.

## Run one test

```bash
E2E_VSIX=... npx playwright test CFG -g "flow: renders"
E2E_VSIX=... npx playwright test CFG specs/update.e2e.ts
```

## Step through (Playwright Inspector)

```bash
E2E_VSIX=... npx playwright test CFG -g "flow: renders" --debug
```

The Inspector opens next to a real VS Code window. Step, pick locators, and
read the call log. Put `await window.pause()` in a spec to stop at one line.

## Read a failure

A failed test keeps a trace and a screenshot. The trace has DOM snapshots of
VS Code and every action.

```bash
# outputs are deleted after each run: keep them with E2E_KEEP_ARTIFACTS=1
npx playwright show-trace <work dir>/test-results/<test-folder>/trace.zip
npx playwright show-report <work dir>/playwright-report
```

CI uploads both as the `vscode-e2e-report` artifact when the job fails.

## Look at VS Code after the run

```bash
E2E_KEEP_ARTIFACTS=1 E2E_VSIX=... npm run test:e2e:vscode
```

The temp folder (profile, installed extensions, workspace) is kept. Its path is
printed at the end of the run. Remove it yourself afterwards.

## Webview and page errors

The error gate fails a test when the webview or the page logs an error. VS Code's
own console noise (scripts from `vscode-file://`) is ignored. Errors with no
source URL are not counted either, but are logged with `console.warn`
(`[vscode-e2e] ignored console error with no source location: ...`). Inline
webview scripts and CSP violations from inline code have no URL, so this gate
does not catch them. The failure text holds the message and stack. To see more,
open the trace and read the Console tab.

## Find a selector inside the webview

The plugin page is two iframes deep:

```ts
window.frameLocator('iframe.webview.ready').frameLocator('#active-frame');
```

`pluginFrame(window)` in `support/vscode.ts` does this. In the Inspector, pick a
locator and it shows the chain.

## Common problems

| Symptom                                                          | Likely cause                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stops at start: "E2E_VSIX is not set"                            | Set `E2E_VSIX` to an existing `.vsix`                                                                                                                                                                                                         |
| Quick Open test times out                                        | Keys went to another window. Leave the VS Code window alone during runs                                                                                                                                                                       |
| "Visualize" button not found                                     | Extension not active, or the file type has no visualizer in the VSIX                                                                                                                                                                          |
| Passes alone, fails in a full run                                | A test left an editor or setting behind. Check the cleanup fixture                                                                                                                                                                            |
| Stops at start: "work dir is too long for VS Code's Unix socket" | The socket path (`<work dir>/r-../u-../<ver>-main.sock`) is over the limit (macOS 103 bytes). Set a shorter `E2E_WORK_DIR`, e.g. `/tmp/mpe2e`. Without the guard it shows only `firstWindow: Target page, context or browser has been closed` |
| Download fails behind a proxy                                    | Set `E2E_WORK_DIR` to a folder whose `vscode-test/` already has VS Code, and `E2E_KEEP_ARTIFACTS=1` so it is not deleted                                                                                                                      |
