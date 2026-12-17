---
name: file-pr
description: File a concise pull request. Use when the user asks to file, open, or create a PR.
---

# File PR

Before filing, check whether a PR for this branch already exists. Review the
diff locally against the base branch (usually `origin/main`) to make sure its
contents match the goal.

PR titles usually become commit messages, so follow the repository's title
conventions. Look at recently merged PRs and Git history for examples. Prefer a
concise, human-readable title that explains why the change matters:

BAD

> ❌ perf(server): negotiate permessage-deflate on the websocket

GOOD

> ✅ perf(server): cut websocket frame size by 70%+ with gzipping

Open the description with a simple explanation of the problem based on the
user's original prompt, then briefly explain the solution. Do not lead with an
implementation inventory:

BAD

> ❌ Removed implicit workspace carry-over from every "new thread" entry point (cmd+n / cmd+shift+o, sidebar v1/v2 buttons, command palette). New threads inherit only the project from context; branch, worktree, and env mode always come from the configured defaults. Deleted buildContextualThreadOptions, startNewThreadInProjectFromContext, and the v1 sidebar's seed-context machinery.

GOOD

> ✅ My "new worktree" default was ignored when starting new threads on existing worktrees. Super unintuitive. Now your preferences always apply.

## Proof (required before opening or updating)

Do not open or mark a PR ready without a `## Proof` section backed by
irrefutable evidence observed on the PR's current `HEAD` (never mocks,
synthetic HTML, or an earlier commit):

- **UI, runtime, and CLI/TUI changes:** capture a screen recording (preferred
  default, showing starting state → action → resulting state, and before/after
  for bug fixes) or before/after screenshots for static visual changes. For
  CLI/TUI work, drive the real terminal and record or screenshot it.
- **Backend, API, library, or config changes (no UI or terminal surface):**
  include real end-to-end reproduction output (such as a `curl`
  request/response, CLI/DB check, or failing-before / passing-after command
  output).
- **Unprovable on this host:** if live proof is genuinely impossible (for
  example, iOS-only work on Linux or missing credentials), include an explicit
  `## Proof gap` explaining why and what was verified instead. Never silently
  omit proof.

Inspect every captured screenshot or extracted video frame yourself before
uploading to confirm it actually proves the change, isn't blank or clipped,
and leaks no secrets or private details.

Upload screenshots and recordings to `donnes-files` under `repos/<repo>/` with
this skill's `scripts/upload-proof` helper by absolute path:

```bash
upload-proof <file> [--repo <name>] [--name <stem>] [--alt <text>]
```

It normalizes video to web-ready `.mp4` paired with a `.png` poster frame,
uploads to R2, verifies HTTP 200 on every URL, and prints ready-to-paste
Markdown (`[![<alt>](...poster.png)](....mp4)` for recordings,
`![<alt>](...)` for images). Never commit evidence or use gists. When updating
an existing PR whose behavior or visible output changed, re-capture proof for
the new head and update the PR body.

End the description with the public model name and harness that made the
changes, for example `Created with <model> in <harness>.` Include subagent
models that wrote part of the change. Use the model name the harness reports.
If model identity is unavailable, name the harness without guessing a model.

Before submission, check the title, description, quotes, and attachments for
secrets and private details.

Open a real PR rather than a draft so review bots run. If `gh pr create` fails
because the GraphQL rate limit is used up, open it through REST with
`gh api repos/<owner>/<repo>/pulls -f title=... -f head=... -f base=... -F body=@<file>`. If the user also asked
to babysit it, continue with the `babysit-pr` skill.

Do not post a follow-up PR comment unless it serves the user's request. When a
comment is needed, use the `leaving-pr-comments` skill.
