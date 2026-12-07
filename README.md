# configs

Personal AI-agent, editor and shell configuration for the MacBook (macOS) and donnes-pc (Omarchy), layered on top of what each machine already owns.

## Install

```sh
git clone https://github.com/donnes/configs.git ~/.donnes/configs
~/.donnes/configs/cli --dry-run
~/.donnes/configs/cli
```

Needs Node.js >=20.12.0 and npm; the launcher installs its own npm dependencies on first run. The profile is Omarchy when `/usr/share/omarchy` exists, otherwise macOS; `DONNES_CONFIGS_PROFILE` overrides it.

## Commands

```sh
./cli --dry-run --only agents,skills   # preview a selection
./cli --only agents,skills             # apply it
./cli --skip packages                  # everything but one component
./cli --interactive                    # pick components in a prompt
./cli uninstall --only nvim            # remove managed links and blocks
./cli health                           # compare the machine with the repo
./cli adopt ~/.agents/skills/my-skill  # move a new local file into the repo
./cli update ~/.agents/skills/my-skill # copy a changed local copy over the repo's
./cli remove-skill my-skill            # delete a tracked skill and its links
```

`./cli --help` lists every option. Always preview with `--dry-run` first.

## Components

| Component | Manages |
| --- | --- |
| `packages` | Missing system packages from `macos/packages.txt`, `macos/casks.txt` or `omarchy/packages.txt` |
| `gh-extensions` | Missing gh extensions from `shared/gh-extensions.txt` |
| `apps` | Omarchy only: desktop apps and the Android SDK, listed in `scripts/install.ts` |
| `agents` | Global agent instructions and Claude Code subagent roles |
| `skills` | Skills, linked into `~/.agents/skills` and `~/.claude/skills` |
| `mise` | Language runtimes and CLIs, the daily `mise prune` job, and on macOS the PATH GUI apps get |
| `atuin`, `nvim`, `gradle`, `tmux`, `git` | That tool's configuration |
| `t3code` | T3 Code themes, linked as `~/.t3/userdata/themes` |
| `shell` | zsh on macOS; bash, Hyprland bindings, `~/.local/bin` scripts and the Europa theme on Omarchy |
| `tinycast` | macOS only: script commands in `~/Scripts/Tinycast` |
| `command-center` | The `fleet` skills. Opt-in; only the command center installs it |
| `rea` | REA for Codex and Claude Code. Opt-in; see below |

Ghostty, Yazi and SSH configs are tracked but not installed by any component.

## Layout

- `agents/`: everything agents read
  - `instructions/`: `global.md` plus `macos.md` and `omarchy.md`. `agents` composes the global file with the machine's OS file into `.generated/agents/<profile>/AGENTS.md` and links it as Codex's `AGENTS.md` and Claude Code's `CLAUDE.md`. Edit the sources, never the generated file
  - `roles/`: subagent definitions, linked into Claude Code's `agents` directory
  - `skills/<group>/<name>`: `macos` and `omarchy` groups install only on that OS, `fleet` only on the command center, every other group on both machines
- `shared/`: configuration both machines use
- `macos/`, `omarchy/`: configuration and package lists for one machine
- `scripts/`: the CLI, in TypeScript
- `tests/e2e/`: end-to-end tests that run `./cli` in a sandbox home
- `COMPUTERS.md`: machine roles; private connection details live in the ignored `COMPUTERS.local.md`

`AGENTS.md` says where a new tool, skill or setting goes and how to run the checks.

## Safety

- Files are linked one by one with absolute symlinks. Skills are linked as whole directories, because Codex ignores a symlinked `SKILL.md`.
- Nothing is backed up and nothing is mirror-deleted. A local copy that differs from the repo prompts to keep it, replace it, update the repo from it, or show the diff. Without a terminal it is kept and reported.
- Untracked files inside managed directories stay in place.
- Files the machine owns (`~/.gitconfig`, `~/.zshenv`, `~/.zprofile`, Omarchy's bashrc and tmux config) get one replaceable marker block instead of a link.
- The CLI never writes below `/usr/share/omarchy` and never edits Omarchy's own files.
- `uninstall` removes only managed links and marker blocks. Packages, apps and mise settings remain.

## Health check

`./cli health` changes nothing. It checks the checkout, the last apply, managed files, packages, mise tools and how they resolve in a new shell, leftover version managers, and background jobs. Drift is a warning; anything missing or failed is a failure and exits 1.

- `--json` prints every check with its status and id, for comparing machines.
- `--strict` also fails on warnings that are not recorded exceptions.

### Receipts and machine intent

Each install or uninstall that is not a dry run writes a receipt to `~/.local/state/donnes-configs/receipt.json`: the revision, the components, the outcome and mise's resolved versions.

A machine describes itself in an optional, hand-written `~/.config/donnes-configs/machine.json`:

```json
{
  "role": "worker",
  "jsRuntimes": "mise",
  "codexHomes": ["~/.codex", "~/.codex-work"],
  "claudeConfigDirs": ["~/.claude"],
  "exceptions": { "override:node": "this box keeps Node 26 as its default" }
}
```

- `role` is `command-center` or `worker`.
- `jsRuntimes` is `mise` (the default) or `vite-plus`. It decides whether node, npm, pnpm, yarn and bun in a terminal come from mise or from Vite+; the `mise` component runs `vp env off` or `vp env on` to match.
- `exceptions` maps a check id to the reason a warning is accepted.

## Packages and upgrades

`packages` and `gh-extensions` install only what is missing and never upgrade an installed package, though a new package can pull newer dependencies. On Omarchy, missing packages go through `yay`, which needs a terminal.

Upgrades are explicit, with each tool's own command: `brew upgrade [name]`, `yay -Syu`, `mise up [tool]`, `gh extension upgrade --all`.

## Other machines and runtime homes

The MacBook is the command center and applies `agents,skills,command-center`; a worker applies `agents,skills`. To provision or refresh another box, use the [provision-box](agents/skills/fleet/provision-box/SKILL.md) skill, which runs this CLI on the target over SSH.

For a second Codex or Claude profile, set its home when applying:

```sh
CODEX_HOME="$HOME/.codex-work" CLAUDE_CONFIG_DIR="$HOME/.claude-work" ./cli --only agents,skills
```

## Things to know

- **Secrets** live untracked in `~/.secrets` as `export NAME=value` lines, sourced for every shell and for the graphical session.
- **Neovim** plugin specs are shared, but each machine tracks its own `lazy-lock.json`. Run `:Lazy sync` and commit the lockfile on each machine after changing plugins.
- **mise versions** differ between machines: the shared list asks for `latest` or `lts`, so each machine has whatever was current at its last `mise install` or `mise up`. Pin in a project's version files where it matters.
- **Xcode** records an exact Node path in `ios/.xcode.env.local`. The daily job repoints it at mise's shim before pruning; run `xcode-node-env <project>` to fix one by hand.
- **`omarchy refresh tmux`** can remove the managed include from tmux's config. Rerun `./cli --only tmux` to restore it.
- **`omarchy/nvim/`** was vendored from omarchy-nvim 2026.8.13-1. Recheck it after major Omarchy upgrades.
- **Third-party skills** are plain copies with no upstream tracking. To update one, install it somewhere temporary with `npx skills add` and copy it over the tracked directory.

## REA

REA is opt-in and pinned to 6.5.0 in `scripts/install.ts`:

```sh
./cli --dry-run --only rea
./cli --only rea
npx --yes rea-agents@6.5.0 doctor --client codex --client claude_code --skill --json
```

Restart Codex and Claude Code afterwards. REA owns its skill directories and rejects symlinks, so don't `adopt` them. Uninstall leaves REA in place, because REA's own uninstall affects every registered client.
