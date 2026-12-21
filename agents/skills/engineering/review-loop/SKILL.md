---
name: review-loop
description: Have one model review your code change and two others check that review, then fix what survives, in rounds. Use when the user asks for your change to be reviewed by other models before it ships, in any words, such as 'review loop' or 'get this reviewed', and when another skill calls for it. To gather several models' opinions on a question, use council.
---

# review-loop

This is a workflow for making your code changes more correct before (or
sometimes after) filing a pull request. tl;dr - Astra reviews your code, Neon
and Opus each check whether Astra's findings are true and matter, and you fix
the blockers that survive, in at most 3 rounds.

A finding being true is not a reason to fix it. Fix blockers with the smallest
change that works, and leave low findings alone: fixing them grows the diff,
and the new code gives the next round more to find.

## Budget

- 3 rounds maximum per change, whatever the risk area or open findings. A
  round is one Astra review, checked by Neon and Opus in parallel. Renaming,
  splitting or restarting the review does not reset the count. Only the user
  can add a round.
- Round 1 is full. Rounds 2 and 3 check only open blockers and the code changed
  since the last round.
- Stop as soon as a round leaves no confirmed blocker. Most changes should need
  1 or 2 rounds.
- One Astra, one Neon and one Opus per round. None may start subagents or
  reviewers.
- Keep a ledger: round, id, severity, outcome, usage if returned. Never guess
  it.

## 1. Scope

Run `git status --short`. Do not stash, discard, or include unrelated
changes. Limit review to the change paths if they separate cleanly.
Otherwise stop and ask.

Find the base after `git fetch origin`:

- PR: `gh pr view <n> --json baseRefName,headRefOid`. Check out the branch
  only if clean. Confirm `HEAD` is the PR head, or ahead only by this
  change. Base: `git merge-base HEAD origin/<baseRefName>`.
- Local: `git merge-base HEAD origin/<default-branch>`. No remote: a base
  the user names, or `HEAD` for uncommitted changes only.

The change is base to working tree in those paths, with untracked files.
Use one diff command all rounds. State intent and out-of-scope in 1-2
sentences. Run covering checks. Do not send code this change breaks. Note
missing or pre-failing checks in the brief.

## 2. Run the reviewers

Each round runs Astra 6.3 High Fast, then Gemini 4 Neon High and Claude Opus
5.6 High in parallel as checkers of Astra's reply. The checkers do not see each
other's reply. Use other models only when the user names them.

In T3, call `orchestrator_capabilities` to resolve the models. Astra runs on
the `codex` provider as `gpt-6.3-astra` with `reasoningEffort: high` and
`serviceTier: priority` (Fast). Neon runs on the `antigravity` provider as
`gemini-4-neon` with `thought_level: high`. Opus runs on the `claudeAgent`
provider as `claude-opus-5-6` with `effort: high`. Start each with
`delegate_task` (`role: "review"`, `mode: "async"`), Astra first, then Neon and
Opus together once Astra's reply is in. Save each `taskId`. New
`clientRequestId` per task. `childThreadId` is storage, not the next target. Do
not use `t3_thread_send`, `create_threads`, or `t3_thread_launch` for review.

In Monocode, use the `app` CLI whose path is in your context. It appears in a
Mono and in a thread whose message started with `/operator`. Without it, tell
the user to resend the request starting with `/operator`, and stop. Resolve
the models with `models.list`, then `sessions.start` one session per model with
its `harness`, `model`, high effort (plus the fast tier for Astra) and
`"runtimeMode": "read-only"`. Keep the session IDs. Add to each brief: "Reply
in one final message under 6,000 characters." `sessions.read` returns only the
last message and caps it there.
In a Mono, set `"notifyOnComplete": true` and end your turn. Elsewhere, run
`../council/scripts/monocode-wait <cli> <id>` from this skill's directory as a
foreground command, and run it again if it exits 3. That script is the one
exception to "do not poll" below. Read each reply with `sessions.read` and
`"maxChars": 6000`.

If T3 tools are not listed, try one direct capability call. Outside T3 and
Monocode, use native subagents that run Astra, Neon and Opus and keep their IDs.
In Claude Code, use a custom subagent only if it is set up to run that model.
Do not substitute a model. If one checker cannot run, for example because its
provider is signed out, continue with the other and name the missing one in the
report. If Astra or both checkers cannot run, report the blocker.

Do not edit scoped files while a review runs. Wait for each notice. Do not
poll or start extra reviewers. Timeout, error, or no reply is not
approval. On failure, cancel, verify stop, restart with the ledger.

Children get no history, so every brief carries the rules. Copy the briefs
below word for word and fill only the `<...>` parts. Do not add focus lists or
ask for edge cases, races or "anything else": that is what makes a loop run
long. If a caller wants something specific checked, state it in Intent.

`<rules>`, the same in every brief:

```
Review only. Do not edit, commit, push, comment on PRs, load skills, or start
subagents.
Every finding is a blocker or low. There is no level between them.
blocker = this change causes it, and either people using the feature normally
will hit it, or it loses data or exposes access in a situation that can
realistically happen. Name the steps that trigger it. No steps, no blocker.
low = everything else, even when true and reproduced: rare timing or ordering,
unlikely failures, unusual setups, problems that were there before, small perf,
extra compat, missing tests, style. Also low: a problem whose fix costs more
code or complexity than the problem does harm.
Reproducing a problem proves it exists, not that it is a blocker.
Low findings are not fixed. List at most 5, one line each, with no fix.
A blocker's fix is the smallest one, preferably deleting or narrowing code.
APPROVE when there is no blocker, even with low findings open. CHANGES only for
a blocker. Finding nothing is a good result.
```

Astra, round 1:

```
<rules>
Repo: <abs path> Base: <sha> Intent: <intent> Out of scope: <scope> Checks: <results>
See: git diff <base> [-- <paths>]; git status --short (read untracked).
Read surrounding code. Find bugs, broken callers, mismatch with intent, and
code, tests, or guards the intent does not need.
Reply:
VERDICT: APPROVE or CHANGES
A1 [blocker] <file>:<line> <claim>. Trigger: <steps>. Fix: <suggestion>
A2 [low] <file>:<line> <claim>
```

Astra, rounds 2 and 3:

```
<rules>
Round <2 or 3> of 3. Repo: <abs path> Base: <sha> Intent: <intent> Out of scope: <scope> Checks: <results>
Open blockers and what was done: <id, claim, fixed: how | disagree: evidence>
Changed since last round: git diff <last> [-- <paths>]; <new or edited untracked files>
Check two things only: whether each open blocker is resolved, and whether the
lines changed since last round cause a new blocker. The rest of the change was
already reviewed. Do not review it again or report on it.
A blocker is resolved when its trigger no longer fails. A rarer variant of it
is low.
Reply:
VERDICT: APPROVE or CHANGES
<id> resolved | still open: <trigger that still fails>
A<n> [blocker] <file>:<line> <claim>. Trigger: <steps>. Fix: <suggestion>
```

Neon and Opus, every round, the same brief to both:

```
<rules>
Round <n> of 3. Repo: <abs path> Base: <sha> Intent: <intent> Out of scope: <scope>
See: <the same diff commands Astra got this round>
You are a checker. Another reviewer, Astra, reviewed this change.
For each blocker answer two questions. Is it true in the code? Does it meet the
blocker definition? If it is true but does not meet it, change it to low.
Judge severity yourself instead of carrying over Astra's. Reject false claims
with evidence (file:line, test, output). If a smaller fix works, give it.
Skip Astra's low findings. Add a finding only for a blocker Astra missed in the
diff above.
Astra's reply:
<Astra's reply, verbatim>
Reply:
VERDICT: APPROVE or CHANGES
A1 blocker|low|rejected <reason>. Fix: <smaller fix, if any>
N1 [blocker] <file>:<line> <claim>. Trigger: <steps>. Fix: <suggestion>
```

## 3. Answer findings

Combine the two checkers' replies:

- Both say blocker: it is confirmed, unless you can show it does not meet the
  definition.
- Neither says blocker: it is closed.
- They split, only one of them added it, or only one checker ran: you decide.
  Follow the trigger steps yourself. It is confirmed only if they fail and it
  meets the definition. Otherwise it is low. Do not ask another model.

Before the first edit of a round, save the reviewed state as `<last>` with
`git stash create`, which leaves the working tree alone. If it prints nothing,
use `HEAD`.

- Blocker: smallest fix. Prefer delete or narrow over new lock, cache, helper,
  retry, or option. If the smallest fix still needs one of those, first try
  dropping or narrowing the part of the feature that needs it. Fix the case
  that happened. Add one focused test that fails without the fix, if intent
  needs it.
- Disagree: say why, with evidence (file:line, test, output).
- Low or out of scope: do not fix it, not even when it is quick. List it as a
  follow-up in the report. The one exception is deleting code this change added
  that the intent does not need.

Update the ledger. Re-run checks and `git diff --shortstat <base>`. If
review grew the diff, cut first. Do not agree just to end the loop.

## 4. Next round

Start one only if this was round 1 or 2, and you fixed or dispute a confirmed
blocker. A fix for anything else is not a reason for another round. Use fresh
`delegate_task`s in T3, `sessions.send` to the saved sessions in Monocode, or
follow up the saved native IDs. Send Astra the rounds 2 and 3 brief, then
Neon and Opus their brief with Astra's new reply.

## 5. Stop and ship

The loop ends in one of three ways:

- **Approved:** no confirmed blocker is left.
- **Limit reached:** round 3 still had blockers. Fix them, prove each fix with
  its trigger and the covering checks, and continue with the task. Do not start
  round 4 to check those fixes. Report them as fixed after the last review.
- **Stuck:** a blocker you cannot fix, or one both checkers confirm and you
  still dispute after round 3. Do not ship. Show both sides in 2-3 lines each
  and let the user decide.

Do not push during the loop, or when it ends stuck. Otherwise push after it
ends if the user asked to push, ship, or update the PR. If you push to a PR,
add above the model blurb:

`Reviewed with review-loop: <N> rounds with <Astra model>, checked by <Neon model> and <Opus model>. Verdict: <approved | limit reached, <n> blockers fixed after the last review>`.

Add effort only if verified.

Report: rounds, models, how it ended, what review changed, diff size
before/after, blockers fixed, low findings left as follow-ups, findings
rejected or lowered with reasons, how you settled splits, usage if exposed
(else say not), pushed or not.
