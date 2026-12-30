---
name: full-push
description: Land a task on the default branch with no pull request. Finish it, prove it, run review-loop, push, then watch CI and the deploy. Use when the user hands over a task and asks for it to go straight to the default branch, in any words, such as 'full push' or 'do this and push it to main'. A request to push commits that are already finished is a plain git push, not this skill.
---

# Full Push

The user is not watching this thread and wants the change on the default
branch without a pull request. You own it from its current state until it is
pushed and you have seen it work there. Agents review the change instead of a
human, so the review and proof steps carry the weight a PR review would.

If the user did not clearly ask for the change to go straight to the default
branch, do not push there. "Full push" and "push it to main" both ask for it.

Read [full-send](../full-send/SKILL.md). Its Testing permission, Proof and
Asking the user sections apply here unchanged. Its PR, babysitting and merge
steps do not; the steps below replace them. Where full-send asks for a PR
link, give the pushed commit SHAs.

The user grants you permission to:

- Commit this task's changes and push them to the default branch as a
  fast-forward.
- Push a `git revert` of your own commits when they break the default branch
  or production.
- Read CI logs, deploy status, and production logs and metrics with access
  you already have.

## Before you start

Stop and ask, offering full-send instead, when the repo does not take direct
pushes:

- Project instructions or a CONTRIBUTING file require pull requests or
  reviews.
- Branch protection or a ruleset rejects the push. Never bypass it.

Commit and push only the changes this session made. Other sessions may share
the checkout, so record what is already there before you edit: `git status`,
`git diff HEAD` and `git log origin/<default>..HEAD`. Leave those edits and
commits as they are, along with any that appear while you work, unless the user
handed them to you as part of the task. You can work on any local branch or
worktree; you push your commits to the default branch, not the branch itself.

## Steps

1. **Finish the change.** Use the smallest change that works. If it leaves
   code, flags or config unused, delete them in the same change.
2. **Prove it.** Follow full-send's Proof. Run the checks CI runs before you
   push, because a failure now lands on the default branch instead of a branch
   you can throw away.
3. **Review it.** Run `review-loop` on the local change. Fix only what it says
   to fix, prove each fix, and don't exceed its 3 rounds.
4. **Commit.** Run `git add <paths>` for your new files, then
   `git commit -- <paths>` with only your files. Never use `git add -A` or
   `git commit -a`. Naming a path commits the whole file, so when a file also
   holds someone else's edits, commit only your hunks from the worktree in
   step 5. Follow the repo's commit message conventions. Put unrelated changes
   in separate commits.
5. **Push.** Run `git fetch origin` and rebase onto `origin/<default>`. If the
   checkout holds someone else's edits or unpushed commits, don't rebase, stash
   or push from it. Add a detached worktree at `origin/<default>`, bring over
   only your commits or hunks, push from there, then remove it. If the
   default branch brought in changes to the code you touched, rerun the checks.
   Before pushing, read `git log -p origin/<default>..HEAD` and confirm that
   every commit and hunk is yours. Then run `git push origin HEAD:<default>`.
   When the push is rejected because the remote moved, fetch and repeat. Never
   force-push the default branch.
6. **Watch it land.** Find the CI runs for the pushed SHA with
   `gh run list --commit <sha>`, then wait on them in the background with
   `gh run watch <id> --exit-status`. In T3 Code, wait with
   `t3_background_wait`. If the repo deploys from the default branch, wait for
   the deploy too, then check the result where you can observe it: the deployed
   version, a smoke request, production logs. The work ends when the change is
   live and you have seen it work, not when the push succeeds.
7. **Fix forward or revert.** If a failure comes from your change, fix it and
   push again with new proof. If production is affected or the fix is not
   quick, push a `git revert` of your commits first, confirm the default
   branch is green, then fix. If a failure is a flake unrelated to your
   change, rerun it once with `gh run rerun <id> --failed` and say so in the
   report.
8. **Report** in your final message: the pushed SHAs, the CI runs and their
   results, what you checked after the deploy, your proof, any reverts, and
   each decision you made for the user.

Stay active from step 1 to step 7. If you end your turn while CI or a deploy is
pending, nobody checks the result.

## Limits

Read-only production access is part of the grant. Production writes are not:
migrations, data fixes, feature flag changes, infrastructure applies. Ask
first, as full-send's Asking the user describes.

Do not send messages that people will read, such as emails to users,
announcements, chat posts or issue replies. Draft them in the report for the
user to finish and send. Commit messages and code comments are fine.
