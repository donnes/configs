---
name: takeover
description: Finish work inherited from a PR, branch, or agent thread when the user requests a takeover. Skip for review or status requests alone.
---

# Takeover

Recover the original goal from the source PR, branch, or thread. Read later
user corrections and outstanding reviews. In T3 Code, use `t3_thread_read`
for a linked thread and `link_pull_request` for a PR you take over.

Check the actual checkout, uncommitted work, source head SHA, intended base,
and full diff. Verify the handoff against the code. Preserve unrelated work.

Check what changed on the base since the branches diverged. If the problem
is already solved, show the evidence and stop. If the goal still holds but
the architecture changed, adapt the solution to current APIs and ownership.
Keep the intended behavior across affected surfaces.

Follow the requested continuation. For a replacement PR, bring the original
commits onto a new branch and commit your fixes separately. For an in-place
or stacked continuation, preserve the branch relationship. Leave the original
PR and branch untouched unless the user authorized changes to them.

Preserve Git authorship and co-author trailers. Credit contributors and link
the source PR in the description before the final model attribution. For an
authorized squash merge, carry human contributor credit into the merge commit
using verified identities. Never guess email addresses.

Recheck the source head before publishing or handing back. Account for any
new work. Inspect the final diff against the intended base and use
`git range-diff` after rebasing to catch dropped or altered changes.
Independently verify the original failure and affected workflows on the final
head, and attach fresh proof (recording preferred for UI/runtime/CLI, or
end-to-end reproduction output for backend) when opening or updating the PR—do
not rely on stale screenshots from the inherited PR.

Use `file-pr` when the request includes filing or updating a PR,
`babysit-pr` for requested monitoring, and `leaving-pr-comments` for
authorized replies. A takeover alone grants no permission to publish,
merge, or close a PR.

Report what you inherited, what changed, how you preserved credit, what
you verified, and any remaining gaps or decisions.
