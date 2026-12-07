# configs

Personal AI-agent, editor and shell configuration for the MacBook (macOS) and donnes-pc (Omarchy). One CLI applies it to the machine it runs on, layered on top of what that machine already owns.

## Install

```sh
git clone https://github.com/donnes/configs.git ~/.donnes/configs
~/.donnes/configs/cli --dry-run
~/.donnes/configs/cli
```

Needs Node.js >=20.12.0 and npm.

## Use

```sh
./cli --dry-run --only agents,skills   # preview a selection
./cli --only agents,skills             # apply it
./cli health                           # compare the machine with the repo
./cli --help                           # every command, option and component
```

## Layout

- `agents/`: everything agents read: `instructions/`, subagent `roles/` and `skills/<group>/<name>`
- `shared/`: configuration both machines use
- `macos/`, `omarchy/`: configuration and package lists for one machine
- `scripts/`: the CLI, in TypeScript
- `tests/e2e/`: end-to-end tests that run `./cli` in a sandbox home
- `COMPUTERS.md`: machine roles

## Guidelines

- Change the repo, then apply it with `./cli`. Don't edit managed files or install tools on a machine directly.
- Preview with `--dry-run` before applying, and run `./cli health` afterwards.
- Installing never upgrades a package. Upgrade with each tool's own command.
- Nothing is backed up or mirror-deleted. A local copy that differs from the repo is kept until you choose what to do with it.
- Never edit generated files or Omarchy's own files.
- Keep hostnames, accounts and secrets out of tracked files.

`AGENTS.md` has the rules for where things go and how to run the checks.
