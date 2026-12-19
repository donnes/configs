---
name: council
description: Put the same request to several models from different providers in parallel, verify what they say and report where they agree and disagree. Use when the user wants more than one model's opinion on a decision, plan, design or change, in any words, such as 'council', 'ask the other models' or 'get second opinions'.
---

# Council

## Before review

Read outstanding PR feedback and run relevant checks. When fixes are in
scope, address known issues first and check the updated implementation.
Skip fixes to code the user plans to replace. For a read-only review,
report findings without editing the checkout or PR.

## Choose delegates

Bring in delegates to help with the user's request, usually for review or
feedback. If the user's instructions name council members, use those.
Otherwise use Claude Fable 5.2 High, Astra 6.3 High from Codex, Grok 4.7 High
from Grok Build, Gemini 4 Neon High from Antigravity, and Muse Wonder Full
from Muse when Muse is available.

In T3 Code, use `orchestrator_capabilities` to resolve the models, then
`delegate_task` to start one delegate per model in parallel. Fable runs on the
`claudeAgent` provider as `claude-fable-5-2` with `effort: high`. Astra runs on
the `codex` provider as `gpt-6.3-astra` with `reasoningEffort: high`. Grok runs
on the `cursor` provider (Grok Build) as `grok-4.7` with
`reasoning_effort: high`. Neon runs on the `antigravity` provider as
`gemini-4-neon` with `thought_level: high`.
Muse Wonder runs on the `muse` provider at its `Full` setting; take the model
id and option name from `orchestrator_capabilities`. When the `muse` provider
is disabled or lists no Wonder model, run the council without it and say so.

In Monocode, use the `app` CLI whose path is in your context. It appears in a
Mono and in a thread whose message started with `/operator`. Without it, tell
the user to resend the request starting with `/operator`, and stop.

1. Run `models.list` to resolve each member's `harness`, `model` and settings.
   Leave Muse out when `models.list` has no Muse Wonder model.
2. Run `sessions.start` once per member with those values, the member's
   effort (`high`, or `Full` for Muse) where the model has it, and
   `"runtimeMode": "read-only"` for review or feedback. Children get no
   history, so put the repo's absolute path and the full request in the
   prompt. Ask for one final message under 6,000
   characters, because `sessions.read` returns only the last message and caps
   it there.
3. Wait. In a Mono, set `"notifyOnComplete": true` and end your turn. Elsewhere,
   run `scripts/monocode-wait <cli> <session ids>` from this skill's directory
   as a foreground command, and run it again if it exits 3.
4. Read each reply with `sessions.read` and `"maxChars": 6000`. A session with
   no reply failed. For a fresh review, use `sessions.send` on the same session.

Elsewhere, use the harness's subagent tools. If Fable, Astra, Grok or Neon,
or a member the user named, is unavailable, report it instead of substituting.

## Review rounds

Give each delegate the goal, scope, relevant diff and check results. Keep
reviews read-only. For code reviews, ask for a score out of 10 and the
realistic regression behind each requested test. Ask reviewers to flag
redundant tests and accept direct proof for narrow fixes or UI polish
when it meets the repository's testing rules.

Verify findings against the code as they arrive. Wait until reviewers finish
with the checkout before editing it. Give explicitly non-blocking reviewers
an isolated snapshot if edits will continue. Treat late results as feedback
and omit their scores.

When fixes are in scope, make the smallest change that addresses each
confirmed problem. Decline unrelated requests with reasons. If a necessary
fix would materially expand the PR, explain the tradeoff and ask before
expanding it. Never add tests or helpers just to improve a score.

Recheck fixes and request a fresh round. Stop when reviewers are satisfied
or only out-of-scope requests remain. Report any unresolved disagreement.

## Reporting

Summarize findings, disagreements and next steps in the thread. For code
reviews, show scores by round. When updating a PR is authorized, put the
table in its description before the final attribution line. Skip a separate
comment. Write `no score` for a missing score.

```markdown
## Council review

Rounds: 2

| Delegate | Round 1 | Round 2 |
| --- | --- | --- |
| Claude Fable 5.2 | 7/10 | 9/10 |
| Astra 6.3 | 8/10 | 10/10 |
| Grok 4.7 | 8/10 | 9/10 |
| Gemini 4 Neon | 7/10 | 9/10 |
| Muse Wonder | 6/10 | 9/10 |
```
