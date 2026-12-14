---
name: full-send
description: Trigger this if the user says 'full send'.
---

# Full Send

Use this workflow through merge only for an explicit "full send" request.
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
3. Run `review-loop`. Address confirmed findings and verify fixes.
4. Update against the intended base using the repo's integration policy.
   Recheck changes and use `file-pr` to open or update a ready PR. Include
   a short verification summary.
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
- For UI or runtime changes, run the app and inspect the affected workflow.
  Attach screenshots to the PR when useful and authorized.

## Merge gate

Confirm all of the following on the latest head.

- Direct proof covers the final diff.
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
