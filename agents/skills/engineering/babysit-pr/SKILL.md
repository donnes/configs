---
name: babysit-pr
description: Monitor a pull request through review and CI. Use when the user asks to monitor, watch, or babysit a PR.
---

# Babysit PR

Keep watch-only and report-only requests read-only. Check the live PR head,
reviews and CI before waiting. If another change already solves the problem,
stop watching, show the evidence and leave the PR open unless the user
authorized closing it.

## Waiting

Use one watcher per PR. Never poll or write a sleep loop. Stay quiet when
an event needs no action.

- In T3 Code, only the owning thread watches. Handle current work, including
  any pending push, then call `watch_pull_request` and end the turn. Call
  `unwatch_pull_request` before handoff, a blocker or a question.
- Elsewhere, run this skill's `scripts/pr-wait` by absolute path. In Claude
  Code use Monitor with `timeout_ms: 3600000`. Otherwise run one long command.

```bash
pr-wait <pr> [--repo owner/name] [--until ready|green|any-change]
```

The default `ready` waits for required checks, Greptile or Macroscope review
of the head, and no unresolved threads. Use `green` for checks alone when
neither bot runs, or `any-change` for the first event. Exit 0 means the
condition passed or the PR merged, 1 needs attention, and 2 means bad input.
Restart after a push, after handling exit 1 or on session resume. Avoid duplicate
watchers.

If the watcher loses access, check `gh api rate_limit --jq .resources.graphql`.
When exhausted, wait for reset before retrying. Where available, use REST
for PR state (`repos/<owner>/<repo>/pulls/<n>`) and checks
(`repos/<owner>/<repo>/commits/<sha>/check-runs`).

## Reviews and CI

- Evaluate checks and new feedback against the latest push. Distinguish CI
  flakes from code failures. Verify bot claims against the source.
- Read `.macroscope/check-run-agents/*.md` when present before replying to
  Macroscope. Treat CodeRabbit as advisory and never wait for it.
- Fix real issues within scope and verify each fix before pushing. Prefer
  deleting or narrowing code. Ask before materially expanding the PR. If a fix
  changes visible behavior or the verified outcome, re-capture proof for the
  new head (via `file-pr`'s `scripts/upload-proof` for recordings/screenshots)
  and update the PR's `## Proof` section.
- Use `leaving-pr-comments` for replies. Resolve fixed or dismissed bot
  threads with evidence. Never dismiss a human review or resolve a human
  reviewer's thread.

## Readiness and merge

Before reporting readiness or merging, fetch the actual target branch.
Check the live head, required checks, reviews and mergeability yourself.
T3 Code reports conflicts but can miss a branch falling behind.

If the PR is BEHIND or DIRTY, or new base commits touched its files since
the last green run, update the branch under the repo's integration policy
when authorized. Recheck the new head. Otherwise report the blocker.

Unless a merge was requested, stop watching and report readiness once the
gate passes. Merge only when explicitly requested and after rechecking the gate.
