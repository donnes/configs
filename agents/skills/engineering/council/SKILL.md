---
name: council
description: Trigger this if the user says 'council'.
---

# Council

Before an audit, address outstanding PR comments, fix known issues, and run
relevant checks. Give council the updated implementation; do not defer known
fixes until reviews return. If the user wants to discard the implementation
and explore new ideas, skip fixes to code being replaced.

Bring in delegates to help with the user's request, usually for review or
feedback. If the user's instructions name council members, use those.
Otherwise use Claude Fable 5.2 High, Astra 6.3 High from Codex, Grok 4.7 High
from Grok Build, Gemini 4 Neon High from Antigravity, and Muse Wonder Full from
Muse when Muse is available.

In T3 Code, use `orchestrator_capabilities` to resolve the models, then
`delegate_task` to start one delegate per model in parallel. Fable runs on the
`claudeAgent` provider as `claude-fable-5-2` with `effort: high`. Astra runs on
the `codex` provider as `gpt-6.3-astra` with `reasoningEffort: high`. Grok runs
on the `cursor` provider (Grok Build) as `grok-4.7` with
`reasoning_effort: high`. Gemini runs on the `antigravity` provider as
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

Elsewhere, use the harness's subagent tools. If Fable, Astra, Grok or Gemini,
or a member the user named, is unavailable, report it instead of substituting.

Give each delegate the request and relevant context. For review or feedback,
keep their work read-only. Collect their responses and summarize the useful
findings, disagreements, and recommended next steps.

Do not wait idle. When a result arrives, check its findings against the code
at once and decide what to fix while the other delegates run. Do not edit
files while a delegate still reviews the same checkout. If the user's
instructions mark a delegate as non-blocking, do not wait for it; treat a
late result as feedback and do not record its score.

For a code review, ask each delegate for a score out of 10.
Count each full review pass as one round.
A fresh review after fixes starts a new round.

If the work ends in a pull request, put the results in the PR description.
Put this section before the model and harness line at the end:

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

If a delegate gives no score, write `no score`. Do not invent one.
If the PR is open, edit the description. Do not post a comment for this.
If there is no PR, put the same results in the final reply only.

If you agree with their recommendations, make the changes and request a fresh
review after. Continue this process until all delegates are satisfied with the
outcome.

Do not let repeated reviews result in scope creep. It is your job to fight to
keep scope limited.
