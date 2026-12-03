---
name: naizo
license: MIT
description: 'Build and update self-persisting interactive HTML applications (dashboards, interactive studios, personal trackers, design option labs, calculators, visual canvases, engineering notebooks, plans, specs, checklists, triage boards, and custom micro-tools) using naizo.js and its built-in #naizodb JSON database. Activate whenever generating an interactive HTML application or inspecting/editing an existing HTML file that uses <script id="naizodb" type="application/json"> or naizo / data-naizo attributes.'
---

# Naizo (`naizo.js`) — Self-Persisting HTML & AI Agent Co-Editing Skill

Use **`naizo.js`** (npm package `naizojs`) to turn any single `.html` file into a living, self-persisting application whose state syncs between the browser DOM, `localStorage`, and `<script id="naizodb" type="application/json">` on disk.

In Japanese, **_naizō_ (ないぞう)** means both **内蔵 (_built-in / housed within_)** and **内臓 (_internal organs_)**: `<script id="naizodb">` is the built-in JSON database inside `<head>`, and `naizo.js` provides the reactive internal organs that bind inputs, repeat lists, and sync human browser edits with AI agent disk edits.

---

## 1. Tier-1 Zero-JS Golden Path (Default for ~90% of Pages)

> **CRITICAL DEFAULT — ZERO CUSTOM JAVASCRIPT:** Standard guides, plans, specs, runbooks, forms, persisted view tabs (pure CSS `:has(:checked)`), collapsible sections (`<details naizo="key" open>`), live text mirrors (`<span naizo="key">`), and `[naizo-list]` checklists require **`0` `<script>` tags in `<body>`**. **Never** write custom JavaScript or call `Naizo.init()`, `Naizo.ready()`, or `window.Naizo.*` unless the user asks for custom interactive logic or live HTTP APIs (Tier 2 — read [`references/advanced-api.md`](references/advanced-api.md) first).

### Core HTML Setup (`Option 1: {}` vs. `Option 2: Populated JSON`)

Every `naizo.js` HTML document sets `<html naizo-id="project-artifact-slug">` (preventing `localStorage` and IndexedDB collisions on `localhost` or `file://`) and places `<script id="naizodb" type="application/json">` + `<script src=".../naizo.min.js" defer></script>` inside `<head>`.

#### Option 1 (`{}`) — Simple & Hand-Written Pages

`naizo.js` auto-seeds `fields` (and any static `[naizo-item]` rows via an auto-inferred template; use Option 2 when pre-populating `<template naizo-template>` lists) from `<body>` defaults on boot—keeping `naizo="key"` explicit without typing initial values twice—and formats `#naizodb` on save:

```html
<!doctype html>
<html lang="en" naizo-id="quick-spec">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Quick Spec</title>
    <script id="naizodb" type="application/json">
      {}
    </script>
    <script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.min.js" defer></script>
  </head>
  <body>
    <h1 contenteditable="true" naizo="title">Quick Spec</h1>
    <label>Owner <input type="text" naizo="owner" value="Alex" /></label>
    <details naizo="notes_open" open>
      <summary>Notes</summary>
      <label><textarea naizo="notes" rows="3">Initial notes...</textarea></label>
    </details>
  </body>
</html>
```

#### Option 2 (Populated `#naizodb`) — `<template naizo-template>` Lists & AI Co-Editing

Place initial list items inside `<script id="naizodb">` (`2`-space indented, `<` escaped as `\u003c`) with a single `<template naizo-template>` and **`0` duplicated static `[naizo-item]` shells** in `<body>`:

```html
<!doctype html>
<html lang="en" naizo-id="launch-plan">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Launch Plan</title>
    <script id="naizodb" type="application/json">
      {
        "_meta": { "id": "launch-plan" },
        "fields": { "title": "Launch Plan", "status": "Draft" },
        "lists": {
          "tasks": [
            {
              "id": "task-1",
              "done": false,
              "task": "Verify offline HTML export",
              "priority": "High"
            }
          ]
        },
        "custom": {}
      }
    </script>
    <script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.min.js" defer></script>
  </head>
  <body>
    <h1 contenteditable="true" naizo="title">Launch Plan</h1>
    <div naizo-list="tasks">
      <template naizo-template>
        <div naizo-item>
          <label><input type="checkbox" naizo="done" /><span>Done</span></label>
          <label><input type="text" naizo="task" placeholder="Action item..." /></label>
          <label>
            <select naizo="priority">
              <option value="">— Priority —</option>
              <option value="High">High</option>
              <option value="Med">Med</option>
              <option value="Low">Low</option>
            </select>
          </label>
        </div>
      </template>
    </div>
  </body>
</html>
```

### CDN & Local Script URLs

- **jsDelivr (readable, ~42.0 KB gzipped / ~188.5 KB raw):** `https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.js`
- **jsDelivr (minified, ~28.2 KB gzipped / 95.9 KB raw):** `https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.min.js`
- **unpkg:** `https://unpkg.com/naizojs@latest/dist/naizo.min.js` (or `dist/naizo.js`; replace `@latest` with an exact version tag to pin)
- **Local / offline:** `<script src="./dist/naizo.js" defer></script>` (`../dist/naizo.js` inside repository `examples/`)

### Tier-1 Declarative HTML Attributes (`naizo` / `data-naizo` supported everywhere)

- **`naizo="key"` (`data-naizo="key"`):** Binds `<input>`, `<textarea>`, `<select>`, `<details>`, `[contenteditable]`, and passive leaves (`<span>`, `<h3>`) to `db.fields["key"]` or `item["key"]`.
- **`naizo-list="name"` (`data-naizo-list="name"`):** Binds `[naizo-item]` children on `<div>`, `<ul>`, `<ol>`, `<tbody>`, or `<table>` to `db.lists["name"]` (keeping multiple `[naizo-list="name"]` containers synchronized and placing `+ Add Item` after `<table>` on table repeaters) unless `naizo-no-controls`.
- **`naizo-item` (`data-naizo-item`):** Marks a repeating row/card (`<div>`, `<li>`, `<tr>`, including self-bound `<li naizo-item contenteditable="true" naizo="text">`), reconciled in place across length changes without losing `document.activeElement` focus/caret; injects hover `↑` `↓` `×` controls (inside the last `<td>`/`<th>` on `<tr>` rows).
- **`naizo-template` (`data-naizo-template`):** Direct-child `<template>` blueprint inside `[naizo-list]` (prefer with `0` static `[naizo-item]` shells in `<body>` under Option 2; if omitted on static rows, `naizo.js` auto-infers the template from the first `[naizo-item]`).
- **`naizo-add="name"` / `naizo-remove` / `naizo-move="up|down"`:** Custom list add/delete/reorder `<button>` attributes (`data-naizo-add`, `data-naizo-remove`, `data-naizo-move`), paired with `naizo-no-controls` (`data-naizo-no-controls`).
- **`naizo-ignore` (`data-naizo-ignore`) vs. `naizo-strip` (`data-naizo-strip`):** `naizo-ignore` excludes subtrees from state while **keeping** them in exported HTML; `naizo-strip` excludes subtrees and **strips** them on `Naizo.exportHTML()` / `⬇ Save to PC`.
- **`naizo-id="scope"` (`data-naizo-id="scope"`):** Scopes `localStorage` (`naizodb_state_`, `naizodb_disk_hash_`, `naizodb_backup_`, `naizodb_ui_`) and IndexedDB handles to `<path>::<scope>`.

### Essential Authoring & Form-Control Rules

- **Explicit binding & plain-text leaves:** Unannotated inputs are never captured, and `id`/`name` are never fallback keys. Passive leaves (`<span naizo="key">`, `<h3 naizo="key">`) live-mirror interactive controls via `textContent` regardless of DOM order (interactive controls always take seeding and `<form>` reset precedence). Never mutate `innerHTML` on `[naizo]`-bound elements, and never bind `password` or `file` inputs.
- **Coercion & safe `<select>` / `<label>` patterns:** `<input type="number"|"range">` stores `number | null`; `<input type="checkbox">` and `<details naizo="key">` store `boolean`; `[contenteditable]` stores plain text (`textContent`); `<select>` always stores `string` (`string[]` on `multiple`—use checkboxes for booleans, never boolean `<select>`). Include `<option value="">— Select… —</option>` on nullable `<select>` controls (`""`/`null` sets `selectedIndex = -1` cleanly without warning, while unknown non-empty values warn and stay preserved in memory). Inside `[naizo-item]`, always **wrap `<label>` around inputs** instead of duplicate `id`/`for` pairs; radio `name` attributes inside `[naizo-item]` are auto-scoped per row.
- **Pass-through keys & non-destructive filtering:** Unbound keys in `fields`, unbound `lists`, and extra item properties (`id`, `estimate`, URLs, sub-arrays) pass through untouched in memory—never add hidden dummy inputs to preserve them. Include a unique primitive `id` (`string | number`) on multi-field list items to unlock item-by-item 3-way merging across additions, deletions, and reorders. Never remove `[naizo-item]` nodes from the DOM to filter; toggle `row.hidden = !matches`.

### Zero-JS Persisted View Tabs (Pure CSS `:has(:checked)`)

Never invent `naizo-tab` / `naizo-panel` attributes or write tab-switching JavaScript. Wrap `<input type="radio" class="sr-only" name="view_tab" value="..." naizo="active_tab">` in `<label>` and toggle panels purely in CSS (works with `0` `<script>` tags and even inside scriptless `<iframe sandbox>` previewers):

```html
<style>
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  .tab-bar {
    display: flex;
    gap: 0.5rem;
    border-bottom: 1px solid #e5e0d8;
  }
  .tab-btn {
    padding: 0.5rem 0.85rem;
    cursor: pointer;
    border-bottom: 2px solid transparent;
  }
  .tab-btn:has(input:checked) {
    border-bottom-color: currentColor;
    font-weight: 600;
  }
  .tabs-root [data-tab-panel] {
    display: none;
  }
  .tabs-root:has(input[name='view_tab'][value='board']:checked) [data-tab-panel='board'],
  .tabs-root:has(input[name='view_tab'][value='metrics']:checked) [data-tab-panel='metrics'] {
    display: block;
  }
</style>

<div class="tabs-root">
  <nav class="tab-bar" role="tablist">
    <label class="tab-btn">
      <input
        type="radio"
        class="sr-only"
        name="view_tab"
        value="board"
        naizo="active_tab"
        checked
      />
      Board
    </label>
    <label class="tab-btn">
      <input type="radio" class="sr-only" name="view_tab" value="metrics" naizo="active_tab" />
      Metrics
    </label>
  </nav>
  <section data-tab-panel="board">Board content...</section>
  <section data-tab-panel="metrics">Metrics content...</section>
</div>
```

---

## 2. Surgical `#naizodb` Disk Co-Editing, Status Pill, & Browser Rules

1. **`<body>` is the template; `<script id="naizodb">` is the canonical data:**
   - Read `<script id="naizodb" type="application/json">` in `<head>` (skipping `<!-- ... -->` HTML comments) to inspect human edits—never scrape `<body>` input attributes. Edit `<body>` to change layout/markup; edit `<script id="naizodb">` to change data.
   - Linked tabs watch `file.lastModified` (~2 s), skip no-op writes to preserve `mtime`, merge unrelated top-level keys (`fields`, `lists`, `custom`) and **per list item** (unique primitive `item.id` across additions/deletions/reorders/per-property edits, plus conservative aligned-prefix edits + appends on `id`-less checklists) while keeping `document.activeElement` focus/caret intact, and back up collisions to `naizodb_backup_<key>` (`5. Restore Backup`). If disk JSON becomes malformed mid-session, `naizo.js` pauses disk writes (`Invalid #naizodb JSON` + `naizodb_raw_backup_<key>` + `4. Repair JSON`) and auto-recovers once valid JSON is saved on disk.
   - **Status Pill (`#__naizodb_host__`):** Renders the `丸に三つ石` (`品`) crest, `1..6` buttons (`1. Link/Unlink Disk` with URL-decoded `suggestedName` & rename-friendly wrong-file guard, `2. Save to PC`, `3. Copy JSON`, `4. Repair JSON`, `5. Restore Backup`, and `6. Reset` in Online Mode and unlinked Local Mode to clear cached browser state), the rightmost `#net` API globe, and 4-corner drag persisted in `naizodb_ui_<key>`.
   - **Browser matrix & dev-server rule:** Live two-way disk sync works out of the box in **Chrome, Edge, Arc, and Opera** (the initial OS Save dialog asks _"Replace?"_ once to confirm in-place write access), via `brave://flags/#file-system-access-api` in **Brave**, and falls back to `localStorage` + `Save to PC` + `Copy JSON` in **Safari & Firefox**. Open local files via `file://` or a plain non-watching static server (`python3 -m http.server`, `npx serve`)—**never** through file-watching live-reload dev servers (**Vite**, **VS Code Live Server**, **BrowserSync**), where every surgical `#naizodb` save triggers a reload loop.
2. **Surgical Node.js `#naizodb` CLI Updater (skips comments/raw-text & avoids `$1`/`$&` corruption):**

```bash
node -e '
const fs = require("fs");
const file = "plan.html";
const html = fs.readFileSync(file, "utf8");
const re = /<!---?>|<!--[\s\S]*?--!?>|(<script(?=[>\s/])(?:[^>"\x27]|"[^"]*"|\x27[^\x27]*\x27)*(?<=[\s/"\x27])id\s*=\s*(?:"naizodb"|\x27naizodb\x27|naizodb(?=[>\s/]))(?:[^>"\x27]|"[^"]*"|\x27[^\x27]*\x27)*>)([\s\S]*?)(<\/script(?=[>\s/])[^>]*>)|<(script|style|title|textarea)(?=[>\s/])(?:[^>"\x27]|"[^"]*"|\x27[^\x27]*\x27)*>[\s\S]*?<\/\4(?=[>\s/])[^>]*>/gi;
let match;
while ((match = re.exec(html)) && !match[1]) {}
if (!match) throw new Error("Missing #naizodb block");
const db = JSON.parse(match[2]);

// Mutate db.fields, db.lists, or db.custom while preserving untouched keys & item ids:
db.fields.status = "Approved";
db._meta = { ...db._meta, updatedAt: new Date().toISOString() };

const json = JSON.stringify(db, null, 2).replace(/</g, "\\u003c");
const next = `${html.slice(0, match.index)}${match[1]}\n${json}\n${match[3]}${html.slice(match.index + match[0].length)}`;
fs.writeFileSync(file, next, "utf8");
'
```

---

## 3. Minimalist Visual Fallback (`Washi Editorial` & Clean `"theme": "system"`)

1. **Author preferences always win first:** Honor any visual style, layout, palette, or CSS library requested by the user.
2. **Default fallback when unspecified (`Washi Editorial`):** Avoid nested drop-shadow bento grids, neon gradients, and badge clutter. Default to warm paper in light mode (`#faf8f5` surface, `#ffffff` inputs, `#1c1b18` ink, `#57534e` muted, `#e5e0d8` `1px` rules, `#a8432b` accent) and warm charcoal in dark mode (`#141311` surface, `#1c1b18` inputs, `#ece8e1` ink, `#2e2c28` borders, `#e07a5f` accent), generous `1.65–1.75` line-height inside a `760px–900px` measure, spaced en-dashes (`–`), and balanced `<= 3`-column tables without `white-space: nowrap` on long signatures.
3. **Clean `"theme": "system"`:** Initialize `"theme": "system"` in `#naizodb` with CSS `@media (prefers-color-scheme: dark)` and **never** call `Naizo.setField('theme', ...)` on initial boot (mutating `store` on boot dirties the baseline and prematurely surfaces `↺ Reset`).

---

## 4. When to Read `references/` (Progressive-Disclosure Router — Load on Demand)

Keep Tier-1 pages dependency-free using Sections 1–3 above. When a task needs Tier-2 custom JS, starter blueprints, or external integrations, obey these three guardrails and load **only** the matching reference guide below:

- **Tier-2 `<script>` hook order:** Plain `<script>` runs _before_ `<script defer>` while `DOMContentLoaded` / `<script type="module">` run _after_ hydration—always attach `window.addEventListener('naizo:hydrate', syncUi)` and `window.addEventListener('naizo:change', syncUi)` **first** at top level (never inside `DOMContentLoaded`), followed by `window.Naizo?.ready(syncUi)`.
- **Read-only `O(1)` views:** Treat `Naizo.get()` and `Naizo.getList()` return values as read-only views; mutate strictly via `Naizo.set*`, `updateItem`, `addItem`, `setList`, or `Naizo.batch()`.
- **Status Pill placement & headless mode:** Use `naizo-pill-corner` (`data-naizo-pill-corner`) when `bottom-right` hosts fixed UI. Only add `naizo-no-pill` (`data-naizo-no-pill`) when the user asks to hide the Status Pill, and surface `⌘S` / `Ctrl+S` or `await Naizo.link()` (`onclick="Naizo.link()"`) so Local Mode users can still link disk files.

| Reference Guide & Web Fallback                                                                                                                                   | When to Read                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **[`references/advanced-api.md`](references/advanced-api.md)**<br>`https://naizo.js.org/references/advanced-api.md`                                              | Custom `<script>` logic, `window.Naizo.*`, `Naizo.batch()`, `naizo-get` / `naizo-post` HTTP & `#net` rules, `naizo-no-pill` / `naizo-pill-corner`, sub-arrays (`slotSignature`), 60fps sliders (`deferPersist`), dynamic `<select>`. |
| **[`references/blueprints.md`](references/blueprints.md)**<br>`https://naizo.js.org/references/blueprints.md`                                                    | Copy-ready starter HTML blueprints: `starter`, `checklist`, `notes` (master–detail), `inventory` (filterable grid), `weather` (`examples/weather.html`), and `option-lab`.                                                           |
| **[`references/cookbook/external-libraries.md`](references/cookbook/external-libraries.md)**<br>`https://naizo.js.org/references/cookbook/external-libraries.md` | Tailwind Play CDN, Basecoat UI (`.dark` & `.select` reset), Lucide, Mermaid, Prism/Highlight.js, Chart.js (`chart.update('none')`), `Origin: null` OpenLayers maps, `canvas-confetti`.                                               |
| **[`references/cookbook/media-and-motion.md`](references/cookbook/media-and-motion.md)**<br>`https://naizo.js.org/references/cookbook/media-and-motion.md`       | Self-contained inline `<svg>` / `data:image/*` pictures, HiDPI `<canvas>`, dual favicons, `<g transform>` + `fill-box` motion, FLIP, modular SVG avatars, Web Audio synth FX & music loops.                                          |
| **[`references/cookbook/forms-and-layouts.md`](references/cookbook/forms-and-layouts.md)**<br>`https://naizo.js.org/references/cookbook/forms-and-layouts.md`    | Dense multi-column CSS Grid `min-width: 0` `<select>` containment, top-aligned `<textarea>`, `data-filled` triage states, drag-safe `<dialog naizo-ignore>`, `naizo-pill-corner` clearance.                                          |
| **[`references/cookbook/data-and-apis.md`](references/cookbook/data-and-apis.md)**<br>`https://naizo.js.org/references/cookbook/data-and-apis.md`                | Offline drag-and-drop CSV (`FileReader` / PapaParse) + `rowHash` dedup + `Naizo.setList()`, Slack/Sheets TSV clipboard exporters, multi-provider `Naizo.fetch()` chains, `#api-receipt` `#selector` rules.                           |
| **[`references/cookbook/cli-and-testing.md`](references/cookbook/cli-and-testing.md)**<br>`https://naizo.js.org/references/cookbook/cli-and-testing.md`          | Quoted-attribute-safe Node.js & Python 3 surgical `#naizodb` CLI writers, `gws` / CSV / `.xlsx` seeding pipelines, and real-browser Playwright verification (`pageerror`, Shadow DOM, `reset()`).                                    |

---

## 5. Installing the Full `naizo` Skill Bundle (`SKILL.md` + `references/`)

Install the complete `naizo/` folder (`SKILL.md`, `references/advanced-api.md`, `references/blueprints.md`, and `references/cookbook/*.md`) for Claude Code, Antigravity, Cursor, GitHub Copilot, Gemini CLI, or Codex:

```bash
# 1. GitHub CLI (gh v2.90+ — installs full naizo/ folder from the latest release)
gh skill install nickosh/naizo naizo

# 2. npm Skills CLI (npx skills — installs full naizo/ folder)
npx skills add nickosh/naizo --skill naizo

# 3. Terminal curl + tar (zero CLI dependencies — extracts full naizo/ bundle)
mkdir -p .agents/skills && curl -fsSL https://naizo.js.org/naizo-skill.tar.gz | tar -xz -C .agents/skills
mkdir -p .claude/skills && curl -fsSL https://naizo.js.org/naizo-skill.tar.gz | tar -xz -C .claude/skills
```

- **4. Manual Download (no terminal required):** Download [`https://naizo.js.org/naizo-skill.zip`](https://naizo.js.org/naizo-skill.zip), unzip it, and place the extracted `naizo/` folder (`SKILL.md` + `references/`) into `.agents/skills/naizo/` or `.claude/skills/naizo/` (or globally in `~/.agents/skills/naizo/` or `~/.claude/skills/naizo/`).

### Experimental / In-Development (`main` Branch)

```html
<!-- Unreleased in-development runtime from main (or local ./dist/naizo.js) -->
<script src="https://cdn.jsdelivr.net/gh/nickosh/naizo@main/dist/naizo.js" defer></script>
```

```bash
# Unreleased @main skill bundle
gh skill install nickosh/naizo naizo@main
npx skills add nickosh/naizo@main --skill naizo
mkdir -p .agents/skills && curl -fsSL https://codeload.github.com/nickosh/naizo/tar.gz/refs/heads/main | tar -xz --strip-components=2 -C .agents/skills naizo-main/skills/naizo
```
