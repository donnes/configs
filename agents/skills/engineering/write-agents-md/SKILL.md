---
name: write-agents-md
description: Create, rewrite, trim or edit a project's AGENTS.md (and its CLAUDE.md pointer) in the structure Monodrive and Switchyard use. Use when asked to write or update an AGENTS.md or CLAUDE.md, add a rule to one, or turn an agent's mistake into a project rule. Not for the global agent instructions in ~/.donnes/configs.
---

# Write AGENTS.md

Every agent reads AGENTS.md at the start of every session, so each line costs
attention on every task. A line earns its place only when an agent would get
something wrong without it. Agents can read the code. The file holds what the
code can't tell them: what the product must never give up, what is dangerous
on this machine, where work usually ends up incomplete, and how to prove a
change works.

## Before writing

- Read the repo: README, manifests and scripts, CI workflows, the check
  script, any existing AGENTS.md, CLAUDE.md or `.cursorrules`, and recent
  commits and PRs. Note the real commands, the live state an agent could
  damage, and everything that touches real users, stores, accounts or devices.
- Read a sibling repo closest in kind. Find them with
  `grep -lE "Non-negotiables|What we never compromise on" ~/Work/*/*/AGENTS.md`;
  Monodrive and Switchyard are native apps. Older ones use the previous
  section names; write the new ones. Copy their structure and voice, not their
  content.
- Search this project's past threads (`t3_thread_search`) for mistakes agents
  repeated and rules the user stated more than once. Those make the strongest
  lines.
- Verify everything you cite. Run each command and check that each path,
  script, setting and API name exists. Every agent will repeat a wrong command
  it finds in AGENTS.md.

The non-negotiables and the glossary are product decisions. Draft them
from what you found, and say in your reply which ones are guesses.

## Structure

Use these sections in this order. Leave out a section the project has nothing
real for, and don't pad one.

### Title and intro

`# <Project>`, then one paragraph: what it is, who uses it, the stack, and
which platforms it supports and which it won't ("macOS only for now; Windows
never"). If the team talks to agents in another language, say so here and
write the whole file in that language. If UI work must start from a
`DESIGN.md`, say so here.

### Non-negotiables

Three numbered items, rarely more. Each has a bold name and a short paragraph:
the value, a number that makes it checkable, and the mechanism that keeps it.
"A name search answers in about a millisecond. Nothing blocks the UI thread on
disk I/O." These break ties: when two reasonable options conflict, the agent
keeps these. Common ones are speed with a budget, agents as users (every UI
action reachable over MCP through one shared service), the user's data and
setup staying theirs, and running well on the cheapest target device.

### How we build

Use this text, adapting the nouns:

> Go after big ideas with small, plain systems. Existing complexity isn't a
> reason to keep it, and impressive architecture isn't a reason to add it.
> Find the constraint that actually matters and build the least that makes
> the right behavior obvious. Think before cutting, and keep the scope to what
> was asked.
>
> Treat these as defaults. When one gets in the way of the task, say which and
> why, and wait for a yes before working around it.

Keep the second paragraph. It lets the developer override any rule, and it
makes the agent raise the conflict instead of silently breaking or silently
obeying the rule.

### Glossary

Start with **you** (the agent reading this file) and **user** (the person
using the product), and add **agent** when agents use the product too.
Without them, "user" drifts between the end user and the developer. Then
define, in one line each, the domain nouns the code, UI and conversation must
share, matching their type or folder names. A glossary is not a feature index.

### Sharp edges

Numbered, so threads can cite "rule 2". Each has a bold name, what goes wrong
on this machine, and the safe way. Include only real, costly traps:

- **Killing by pattern** is almost always first. No `pkill -f`, `killall` or
  killing a PID found by name or path: the user runs the same app, and the
  agent's own process has the worktree path in its arguments. Kill only the
  PID captured at spawn.
- **Live state**: the real database, config, index or store the installed
  app uses. Name the path and say how dev builds stay isolated (their own
  folder, data copied in and never back out).
- **Real side effects**: uploading to a live store, opening links in the
  user's browser, writing to real accounts, changing signing or bundle IDs.
- **Taking the user's focus**: raising windows, grabbing the keyboard, or
  changing the clipboard while the user works.
- **Editing vendored or generated code**, with where the fix goes instead.

### Done means everywhere

Open with: "A change usually breaks by working where you tried it and nowhere
else. Before you call it done, go through this list and say which entries the
change touched:". Then list the project's surfaces: entry
points (mouse, keybinding, menu, command palette), platforms and clients,
agent access to the same service, contracts (schemas and file formats: add
fields, never rename or remove them), reverse states (a way in needs a way out
and a way to see it), failure paths, and docs. Because the agent must say
which entries applied, the user can see what it skipped.

### Layout

One bullet per top-level directory or package: what it owns, what it must not
depend on, and where each kind of new code goes. Stay at the directory level.
A file-by-file map goes stale with every PR and becomes the line every branch
conflicts on, and agents can list files themselves. Name the boundaries the
code can't show, such as "`core` has no UI dependency" or "never import from
`.repos/`".

### Running

Install, run and build commands, plus the dev-state rules: where dev builds
keep state, how ports are picked, reusing a server that's already running, and
"stop what you started, by its PID". Mark commands that are for a person at
the keyboard, such as a watcher that relaunches into the foreground, so agents
don't use them.

### Verifying

- The command that runs what CI runs and when to run it, the targeted command
  for iterating, and the repo-wide runs to leave to CI.
- What deserves a test and what doesn't (types, layout, copy, wiring). Extend
  an existing test before adding one. A bug fix's test fails before the fix,
  for the reason the bug describes. No sleeps, polling or wall-clock
  assertions.
- How to see a change in the real app: the verification skill or tool, the
  isolated data it uses, and when to ask before opening browsers or using
  computer use.
- Performance claims need a number from the target device or from the
  benchmark the repo names.

Name the lint rule, check script or config that enforces each rule it can.
When a rule could be enforced that way, offer to add the check instead of more
prose.

### Conventions

Code conventions an agent would otherwise get wrong: complexity at the
boundary (adapters and platform quirks) while the core and views stay simple;
thin transports (decode, call one service, map errors); inferred types and no
`any`-style escape hatches; no comment by default, and a comment only for a
constraint, an external quirk or an invariant; how user-facing errors are
worded.

### Pull requests

- Never open a PR unless the person you're working for asks.
- Conventional commit titles in plain language, with a real example scoped to
  this repo.
- The body states the problem, then the fix, then a mandatory `## Proof`
  section observed on the final head.
- UI, runtime, and CLI/TUI changes need a screen recording (preferred) or
  before/after screenshots; backend changes need real end-to-end output (such
  as `curl` or CLI/DB checks). Say where evidence is hosted; never commit it.
- One request is one PR.

### Documentation

"Most changes need no documentation. Agents can read the code." Add a doc only
for a decision or constraint that spans components and that the code can't
show, and rewrite it when the decision changes instead of appending to it.
Plans, research notes and agent scratch files stay out of the repo: track
plans in issues, and name the gitignored scratch folder.

Optional sections, only when they're real: Design (a pointer to `DESIGN.md`),
Skills (where repo skills live, which one to start with, and that the repo's
rules beat a skill's), a sibling project to reuse components from, and
Production.

## Writing rules

- Write for a capable agent that is new to this repo. Use plain words, short
  sentences and active voice.
- Give the reason with the rule. The reason lets an agent handle the case
  nobody foresaw.
- Prefer real paths, commands, numbers and example titles to abstractions.
- Every "never" names the safe alternative.
- Number items only where order or citation matters. Never put counters in
  headings.
- Leave out history ("X was removed"), feature inventories, PR summaries,
  stack lists the manifests already show, and variables `.env.example`
  already lists.
- Aim for under 150 lines. When it grows past that, look for file maps,
  procedures that belong in a skill or doc, and rules a lint could enforce.
- Don't let tools append long generated blocks. Move them to a skill or a
  linked file.

## Wiring

- `CLAUDE.md` contains only `@AGENTS.md`, so every harness reads one file.
- Repo skills live in `.agents/skills/`, and `.claude/skills/` links to them.
- A subproject with its own stack gets a short section, or its own AGENTS.md
  once it's large.

## Editing an existing AGENTS.md

- Put a new rule in the section it belongs to, next to related rules. Don't
  add a notes section at the bottom.
- When a rule changes, rewrite its line. Delete rules that no longer hold.
- When an agent made a mistake, write the failure and the safe path in the
  same change that fixes the mistake.
- When the user states the same preference twice, make it a rule.
- Update AGENTS.md in the same PR as the code change that makes it wrong.
- Reread the whole file afterwards and make sure the new line doesn't
  contradict another one.

## Finish

Report which non-negotiables and glossary terms are guesses, which
commands you ran to verify the file, and what you left out on purpose. Don't
commit unless asked.
