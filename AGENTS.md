# donnes/configs

This repo is the source of truth for Donald's machines: the MacBook (macOS,
command center) and donnes-pc (Omarchy, worker). `./cli` applies it to the
machine it runs on and detects the OS. Read `./cli --help` for commands and
components, and `scripts/` for what each component does.

## Changing a machine

- Change the repo, then apply it with `./cli`. Don't install packages or edit
  managed files on the machine directly; the other machine would never get
  the change.
- Preview first with `./cli --dry-run --only <components>`, then apply the same
  selection. Afterwards, run `./cli health`; it should report no failures, and
  its receipt line should say the run completed.
- Apply changes on donnes-pc over SSH (`ssh donnes-pc`) from its own checkout,
  `~/.donnes/configs`, after the change is merged and pulled there.
- Update a machine's checkout with `git fetch origin && git merge --ff-only
  origin/main`, not `git pull`. T3 Code's auto-pull fast-forwards checkouts in
  the background, and a `git pull` that races it fails with `Cannot rebase onto
  multiple branches`.
- `./cli`'s `packages` and `gh-extensions` steps install only what is missing
  and don't ask to upgrade installed packages, though a new package can pull
  newer dependencies. Upgrades are separate, explicit commands (`brew upgrade`,
  `yay -Syu`, `mise up`, `gh extension upgrade --all`); don't run them as part
  of an unrelated change.

## Where things go

- Language runtimes and CLIs: `shared/mise/conf.d/donnes.toml`, used on both
  machines. Agent CLIs that Omarchy installs itself as packages (claude,
  codex, antigravity-cli, grok, muse) go in
  `macos/mise/conf.d/donnes-macos.toml` instead. System packages: `macos/packages.txt`, `macos/casks.txt`
  and `omarchy/packages.txt`. gh extensions: `shared/gh-extensions.txt`, shared
  by both machines and installed by the `gh-extensions` component.
- Only list tools Donald runs directly. Dependencies other tools need stay with
  whatever needs them.
- JavaScript globals go through `bun add -g`, not npm or pnpm.
- fastlane and atuin stay system packages.
- Everything agents read lives in `agents/`.
- Skills: every skill is `agents/skills/<group>/<name>`. The groups
  `animation`, `design`, `engineering`, `personal` and `pstack` install on
  both machines; `macos` and `omarchy` install only on that OS; `fleet`
  installs only on the command center. `pstack` holds the skills we kept from
  Lauren Tan's pstack, adapted for T3 Code, and `personal` those tied to
  Donald's own setup and preferences, such as html-communication. We edit
  vendored skills freely; nothing tracks their upstream, so an update is a
  fresh copy. Skill names stay unique across groups, because each installs as
  `~/.agents/skills/<name>`. `adopt` puts a new skill directly in
  `agents/skills`; move it into a group.
- Agent instructions: edit `agents/instructions/global.md` or the OS file
  beside it (`macos.md`, `omarchy.md`), never the generated
  `.generated/agents/*/AGENTS.md`. Subagent definitions go in
  `agents/roles/<name>.md`; the `agents` component links them into
  Claude Code's `agents` directory.
- Private details (hostnames, SSH aliases, account mappings) belong in the
  ignored `COMPUTERS.local.md`, never in tracked files. A machine's role,
  JavaScript runtime owner (`jsRuntimes`), runtime homes and accepted health
  exceptions go in its own
  `~/.config/donnes-configs/machine.json`; the CLI writes its apply receipt to
  `~/.local/state/donnes-configs/receipt.json`. Neither is tracked.

## Omarchy

Never hand-edit Omarchy's files, including `~/.config/mise/config.toml`. The
CLI goes through Omarchy's and mise's own commands (`omarchy-pkg-add`, the
`omarchy-install-*` installers, `mise settings add`, `mise unuse -g`). Keep
Omarchy's `upgrade.auto_prune = false`.

## Checks

```sh
npm run check                  # TypeScript
npm test                       # the end-to-end suite (npm run test:e2e)
npm run test:e2e -- -k receipt # tests whose names match
```

Run both on macOS, and on donnes-pc when a change affects Omarchy.

## Tests

The suite in `tests/e2e/` is end-to-end only, following the same rules as
t3code's testing strategy:

- Every test runs the real `./cli` (or a shipped script such as
  `macos/bin/xcode-node-env`) in a sandbox from `tests/e2e/harness.py`. Never
  import or mock the TypeScript modules, and don't add exports, flags or hooks
  that only tests use.
- Doubles exist only for external commands, in `tests/e2e/boundary.py`. They
  keep the state the real tool keeps and reject what it rejects; an invocation
  they don't model fails the test. Add a case there when the CLI starts running
  a new command, instead of accepting anything.
- Assert what the user or machine ends up with: files, receipts, the doubles'
  state, `health --json` statuses and ids. Assert exact arguments only when they
  are the external contract, such as REA's pinned version.
- The sandbox environment is an allowlist and its directories live under the
  ignored `.scratch/e2e`; never point a test at the real home, runtime homes or
  package managers.
- Add a test for a new invariant or a real failure, preferably as a row or step
  in the test that already owns the behavior. A regression test must fail
  without its fix.
