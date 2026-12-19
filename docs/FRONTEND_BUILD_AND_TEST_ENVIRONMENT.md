# Frontend build and test environment

This note records the local release-validation environment for the React
application. It does not change Render configuration or application runtime
settings.

## Supported local release command

Use Node **20.20.2** and run the normal build wrapper with an explicit
2 GB Node old-space cap:

```bash
NODE_MAX_OLD_SPACE_SIZE=2048 npm run build
```

The wrapper keeps the project defaults for release builds, including disabled
source maps and the existing post-build `react-snap` verification. Set
`PUPPETEER_EXECUTABLE_PATH` only in the local shell when `react-snap` needs an
already-installed compatible Chromium executable; never hardcode a local path
in project files.

Run one build at a time. A historical WSL kernel OOM involved two concurrent
webpack builds, each reaching roughly 5 GB RSS. A later build that stopped
without a kernel OOM was an execution-session timeout, not evidence of an
application compile failure. Check the process exit status, `dmesg`, and the
generated `build/` output before classifying a failure.

### react-snap browser

`react-snap` needs a Chromium revision compatible with the locked Puppeteer
package. A Windows Chrome executable may be installed but still be incompatible
with that older local Puppeteer version. If its bundled browser is missing,
restore only the locked package's local browser before rerunning the normal
postbuild check:

```bash
node node_modules/puppeteer/install.js
npm run postbuild && npm run verify:react-snap
```

This is a local test-environment repair: it changes neither package manifests
nor lockfiles, application code, Render configuration, or production runtime.

## Canvas-dependent React tests

The lockfile includes optional `canvas@2.11.2`, used by the Jest/jsdom
dependency chain. An isolated worktree installed with lifecycle scripts
disabled has the package source but no native `canvas.node`, so Jest fails
before executing any tests.

With Node 20 selected, repair only the local worktree installation using the
locked version:

```bash
npm rebuild canvas --foreground-scripts
```

This downloads or builds the ABI-compatible optional binary and does not alter
`package.json` or `package-lock.json`. Verify it before running tests:

```bash
node -e "const canvas = require('canvas'); console.log(canvas.version)"
```

If the binary download is unavailable, report the environment limitation; do
not remove Canvas-dependent tests or add an application-level mock merely to
obtain a passing suite.
