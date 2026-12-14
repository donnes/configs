---
name: html-communication
description: Write a standalone HTML page that presents a report, quick report, audit, plan, spec, write-up, summary, comparison, chart, benchmark or UI mocks, and publish it only after Donald confirms. Use whenever the user asks for HTML, a page or a visual report to read or share, even when they don't name this skill.
metadata:
  harness: [claude, codex]
  platform: [darwin, linux]
  scope: fleet
  requires: "npx (postplan is run via npx), Helium (renders the X image)"
---

# HTML Communication

## When to Use

### ✅ DO

Use this skill when the user wants a plan, spec, write-up, findings, summary, report, comparison, chart, benchmark, or set of UI mocks presented as readable HTML.

### ❌ DON'T

Do not use it for HTML that ships as part of a product.

## Document

Create one self-contained HTML file, capped at 512 KB.

### ✅ DO

- Write it like a spec, not a landing page: dense, scannable, no hero, decorative chrome, marketing voice, or em dashes. Large numbers are fine on data pages when they carry the answer.
- Prefer one chart, table or compact list that answers the question. Add another section only for a distinct finding.
- Take every color, font and the page padding from the Look tokens below.
- Make it mobile-readable with a responsive viewport and no fixed-width layout.
- Use semantic HTML, inline CSS, inline SVG, and HTTPS or data-URL images.
- Use an inline classic script only when interactivity materially helps. Keep scripted pages useful without JavaScript; the sandbox blocks storage, fetch, workers, frames, forms, and popups.
- In script-free files, give external links `target="_blank"` and `rel="noopener noreferrer"`. If any script exists, omit `target="_blank"`.

### ❌ DON'T

Never include external or module scripts, inline event handlers, `javascript:` URLs, forms, frames, embeds, objects, applets, meta refresh, linked stylesheets, secrets, private URLs, or local filesystem paths.

## Words

Keep visible prose under 100 words for quick reports and 250 for full reports, excluding data and code. These are ceilings. A headline and chart can be the whole report. Preserve requested detail and any caveat that changes the conclusion.

### ✅ DO

- Start with one short headline stating the result, such as "All 44 tests passed". Include a number when it matters. Skip the subtitle, introduction and recap.
- State each finding once, in one line. If the chart or table already shows it, delete the sentence. Keep labels, units and denominators needed to read the data.
- Keep warnings and required actions visible. Put optional evidence or lengthy methods in native `<details>` with a specific `<summary>`.
- Use two to four plain words for a section heading. Omit it when the headline or labels already identify the content.
- Keep code identifiers in their real case, such as `useMemo` and `u64`, even inside uppercase labels.

### ❌ DON'T

- Don't put an eyebrow, kicker, product name, tagline or category tag above or beside the headline. "Acme | THE ALL-IN-ONE WORKSPACE", "Acme | PERFORMANCE" and "// What changed and why it matters" are all banned.
- Don't mention the PR, its number, title, branch or commit unless Donald asks.
- Don't write jokes, slogans, punchlines, teasers or clever section headings, such as "Fast was never fast enough." or "What we left on the table".
- Don't prefix headings or labels with `//`, `#`, numbers or other decoration.

## Look

Use the Harbor palette below with [dithercn](https://dithercn.dev/) ordered shading. Include both modes in each file. Follow the reader’s system appearance with CSS and default to dark when no preference is available. Use Harbor blue for the main result, muted ink for comparison bars and orange for warnings. The masks work offline without scripts.

```css
:root {
  color-scheme: dark;
  --bg: #0b1018;
  --surface: #11161e;
  --rule: #20252e;
  --grid: #1a1f27;
  --fg: #dbe4f0;
  --body: #b1bac5;
  --bar: #888f9a;
  --accent: #5b9cf2;
  --warning: #ff9e64;
  --bad: #ff7a93;
  --good: #9ece6a;
  --c5: #8cc4ff;
  --surface-2: #151b23;
  --c1: var(--accent);
  --c2: var(--warning);
  --c3: var(--good);
  --c4: var(--bad);
  --c6: var(--bar);
  --font: "Inter", -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
  --mono: "JetBrains Mono", "Geist Mono", ui-monospace, "SF Mono", Menlo, monospace;
  --pad: clamp(20px, 5vw, 96px);
  --radius: 2px;
  --dither: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Cpath d='M0 0h2v2h-2zM4 0h2v2h-2zM2 2h2v2h-2zM0 4h2v2h-2zM4 4h2v2h-2zM6 6h2v2h-2z'/%3E%3C/svg%3E");
  --dense: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Cpath d='M0 0h2v2h-2zM2 0h2v2h-2zM4 0h2v2h-2zM6 0h2v2h-2zM2 2h2v2h-2zM6 2h2v2h-2zM0 4h2v2h-2zM2 4h2v2h-2zM4 4h2v2h-2zM6 4h2v2h-2zM2 6h2v2h-2zM6 6h2v2h-2z'/%3E%3C/svg%3E");
}
@media (prefers-color-scheme: light) {
  :root {
    color-scheme: light;
    --bg: #f5f7fa;
    --surface: #ffffff;
    --rule: #dfe2e6;
    --grid: #e6e8ec;
    --fg: #1b2533;
    --body: #474f5b;
    --bar: #727983;
    --accent: #2f6fd0;
    --warning: #b15c00;
    --bad: #c64343;
    --good: #587539;
    --c5: #1f5fbf;
    --surface-2: #eaecf0;
  }
}
html { background: var(--bg); color: var(--fg); font-family: var(--font); }
body { margin: 0; padding: var(--pad); }
```

Use only these tokens in the rest of the CSS. Don't map them to a harness's theme variables.

### Type

- **Headline:** `--font`, weight 700, `line-height: 1.05`, `letter-spacing: -.035em`, `font-size: clamp(32px, 5.5vw, 80px)`. Color the key figure `--accent`.
- **Section heading:** `--font`, weight 600, `--fg`, sentence case.
- **Body:** `--font`, `clamp(16px, 1.8vw, 28px)`, `--body`. Inline code sits in a `--surface-2` chip with a `--rule` border and `--radius`.
- **Optional panel title:** `--mono`, uppercase, `letter-spacing: .15em`, `--fg`, in a `--surface-2` header row with its qualifier ("lower is better") right-aligned in `--body`.
- **Row label:** `--font` in `--fg`, with a sublabel only when needed to distinguish rows.
- **Values and deltas:** `--mono`; deltas in `--accent` (or `--bad` when worse), neutral notes like "baseline" in `--body`.
- **Footnote:** `--mono`, small, `--body`, with key numbers lifted to `--fg`. Include only source or method details that affect interpretation.

### Surfaces

- Group related rows with spacing. When a panel helps, use `--surface` with a 1px `--rule` border and `--radius`. Use `--surface-2` for an optional header row.
- Keep text, table cells and code on solid backgrounds. Skip glows, shadows, smooth color washes and full-page noise.

### Ordered dither

Give the first screen one clear dithered element. Use the main chart fill when present. For prose, tables or mocks, use a short strip under the opening result, outside any mock. Keep product UI faithful to its own design. Apply the same choice to the X version.

The masks repeat a 4×4 Bayer tile with 2px squares. Use `--dither` for normal ink and `--dense` for emphasis. Never stretch the tile or mask text. To fade blue pixels into the page, put this on the opening text block. The gradient controls only the visibility of the pixels.

```css
.result::after {
  content: "";
  display: block;
  margin-top: 16px;
  width: min(100%, 320px);
  height: 16px;
  background: var(--accent);
  mask-image: var(--dither), linear-gradient(to right, var(--fg), transparent);
  mask-composite: intersect;
}
```

## Charts and Benchmarks

Read `references/charts.md` before building a chart, benchmark table or metric page.

## UI Mocks

When the user asks for variants:

### ✅ DO

- Render real styled variants, not descriptions.
- Label them `A`, `B`, `C`... for easy selection.
- Lay them out for direct comparison.
- Keep one file across iterations so its Postplan URL stays stable.

## Publish

Publishing to Postplan makes the page reachable by URL, so it needs Donald's confirmation every time, including for re-uploads of an already published file and in Auto mode.

### ✅ DO

1. Write the HTML file locally.
2. If the harness has a tool that shows HTML inline in the conversation, show the file there with the palette and padding above.
3. Ask two questions in one call to the harness's question tool, such as Claude Code's `AskUserQuestion` or Codex's `request_user_input`: whether to publish it to Postplan, and whether to make a version to post on X (see Post on X). Ask the second one every time; the full page is usually too long for one image. Without a question tool, ask both in the reply and stop.
4. Only after Donald confirms, run `npx postplan upload <file path>` and report the returned URL. Otherwise, report the local path.
5. If he wants the X version, build and render it as described below.

Re-upload the same absolute path to update the existing URL. Use `npx postplan upload <file path> --new` only when a new draft is wanted.

If validation fails, fix the markup and retry. If a scripted upload needs authentication, ask the user to run `postplan auth login`, then retry without removing the requested interactivity.

### ❌ DON'T

Never upload without confirmation, open a browser, or claim the document is hosted before upload succeeds. Do not verify in a browser unless the user asks. A harness's own HTML preview tool is fine for checking charts.

## Post on X

The X version is a separate 1600×900 image that tells the page's main point on its own. Don't screenshot the full page or shrink it to fit.

### ✅ DO

- Write it as a second file next to the page, named `<page>-x.html`, with a fixed `1600px` × `900px` body, `overflow: hidden` and the Look tokens. The fixed size replaces the mobile-readable rule for this file only.
- Use the page's headline word for word. Don't write a new one for the image, and don't swap in a PR title or a post caption.
- Under the headline, keep only the one chart, table or three to five rows that prove it, and a footnote with the source or method. Leave out sections, prose and secondary charts. The Words rules apply here too.
- Size for a phone timeline, where X shows the image at about a quarter of its width: headline at least 72px, every other text at least 28px, padding at least 64px. If the content doesn't fit at those sizes, cut more instead of shrinking it.
- Render it with headless Helium (Chromium), using a profile in the scratch folder so it doesn't touch the running browser:

  ```sh
  helium=/Applications/Helium.app/Contents/MacOS/Helium  # Linux: /usr/bin/helium-browser
  "$helium" --headless --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --user-data-dir="<scratch dir>/helium-x" --window-size=1600,900 \
    --screenshot="<page>-x.png" "file://<absolute path>/<page>-x.html"
  ```

- Look at the PNG before reporting it. Fix clipped text, overflow and empty areas, then render again. Report the PNG's absolute path.

### ❌ DON'T

Don't upload the X version to Postplan unless Donald asks; the PNG is what he posts. Don't post to X yourself.
