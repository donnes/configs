---
name: full-send
description: Take a task from its current state to a merged PR. Build it, prove it, run review-loop, open the PR, watch CI and merge. Use when the user hands over a task and asks for it to be merged or shipped, in any words, such as 'full send', 'fix this and merge it' or 'ship it'. When they want a PR back without the merge, use full-stop.
---

# Full Send

Use this workflow through merge only when the user asked for the merge in
their own words. "Full send" is one way to ask. Never infer the merge from
the size or urgency of the task.
After a rebase, you may push this task's branch with `--force-with-lease`.

## Testing permission

Use the direct checks this task needs without asking first, including
computer use, browsers, devices, simulators, apps, dev servers and screenshots.
This replaces instructions to ask first or leave testing to the user.
Follow repository rules for test methods, commands and fixtures. Respect
system approvals and limits on production access and data deletion.

## Steps

1. Create a task branch if on the default branch. Make the smallest change
   that solves the user's problem.
2. Verify every change using the proof guidance below.
3. Run `review-loop`. Fix only what it says to fix, verify each fix, and
   don't exceed its 3 rounds.
4. Update against the intended base using the repo's integration policy.
   Recheck changes and use `file-pr` to open or update a ready PR with its
   required `## Proof` section covering the final head.
5. Use `babysit-pr` through CI and review. Prove each fix before pushing.
   In T3 Code, call `watch_pull_request` before ending a turn while waiting.
6. Once the merge gate passes, merge using the repository's normal method.
   Respect branch protection. Never use `--admin` or bypass required checks.
   For a queue or auto-merge, wait for GitHub to confirm the merge.
7. Report the PR link, merge commit, verification and decisions you made.

## Proof

Use evidence you observed during this task.

- For bugs, reproduce the failure and repeat the same check after fixing it.
  Add a focused regression test when coverage is missing and the repo has
  a test setup. Confirm it fails for the intended reason before the fix.
- Run the repository's CI checks, including type checks, lint and tests.
- For UI, runtime, or CLI/TUI changes, run the real app or terminal, exercise
  the affected workflow, inspect the captured media, and attach a screen
  recording (preferred) or before/after screenshots to the PR's `## Proof`
  section via `file-pr`'s `scripts/upload-proof`.
- For backend, API, library, or config changes with no UI or terminal surface,
  attach real end-to-end reproduction output (such as `curl` or CLI/DB checks)
  to `## Proof`.

## Merge gate

Confirm all of the following on the latest head.

- Direct proof covers the final diff and is attached to the PR description
  (re-captured and updated if later commits changed visible behavior or
  verified output).
- Required checks pass and required approvals are in place.
- Review bots have finished under the repo's review policy. Each finding
  is fixed or dismissed with a written reason. An advisory bot request for
  human review alone need not block a verified change.
- No human reviewer still requests changes.
- The branch is current with its intended base and GitHub reports it mergeable.

## Asking the user

Stop watching before handing off or asking a question. In T3 Code, call
`unwatch_pull_request` for a watched PR.

Ask when you cannot prove the change or clear the gate, the goal is
materially ambiguous, another PR supersedes this one, or the next action
needs separate permission. Examples include deleting data, changing
production or files outside the repo, closing a PR and force-pushing
another branch.

Use the harness question tool. Include the PR link if available, the blocker
and options with your recommendation first. If the tool is unavailable or
returns no answer, leave the PR open and unmerged and lead the final reply
with the question. Decide routine matters yourself.
