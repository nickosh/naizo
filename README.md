<div align="center">

<img src="site/logo.svg" width="62" height="62" alt="naizo.js logo" />

# `naizo.js`

**Self-persisting HTML for human & AI workflows.**

[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](#)
[![Bundle Size](https://img.shields.io/badge/min%2Bgzip-~28.2_KB-blue.svg)](#)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](#license)

_`naizo.js` is a zero-dependency JavaScript library that turns any single `.html` file into a self-saving local-first application — from custom dashboards, interactive studios, and personal trackers to calculators, notebooks, specs, and more._

_Your data lives in a built-in JSON block (`<script id="naizodb">`) right inside the HTML file, so humans in the browser and AI agents on disk can read, build, and update the exact same file without a backend server._

[Why Naizo?](#why-naizo) · [How It Works](#one-html-file-shared-by-humans--ai-agents) · [Quick Start](#quick-start) · [Starter Examples](#starter-app-blueprints) · [AI Agent Skill](#ai-agent-skill-skillsnaizoskillmd) · [Attributes & API](#declarative-html-attributes--windownaizo-api) · [Modes & Browsers](#browser--mode-capability-matrix) · [Status Pill & Buttons](#status-pill-action-buttons-16-dot-logo-states--net-network-indicator) · [Full Usage Guide](docs/USAGE.md)

</div>

---

## Why Naizo?

A single `.html` file is one of the simplest, most versatile formats on a computer. Whether you write one by hand with a few HTML tags or generate one in seconds with an AI agent, a single file can be a custom dashboard, an interactive studio, a personal tracker, a calculator, a notebook, or a living specification — far richer than plain Markdown, with zero build tools or framework setup.

Yet standard HTML has two everyday limits: **edits in the browser vanish on refresh**, and saving to `localStorage` traps your changes inside your browser profile where the `.html` file on disk — and any CLI or IDE AI agent working alongside you — cannot see them.

In Japanese, **_naizō_ (ないぞう)** has two meanings that share the same pronunciation — and `naizo.js` brings both to standard HTML with a single `<script>` tag:

- **内蔵 (_naizō_ — Built-In):** Everything lives inside one self-contained `.html` file. Your document carries its own clean, readable JSON database (`#naizodb`) right inside `<head>` alongside its layout and styles — no backend server to host and no separate `.json` sidecar file to manage.
- **内臓 (_naizō_ — Internal Organs):** Plain HTML markup is a static skeleton. `naizo.js` gives it working internal organs: fields and text blocks that remember what you type, repeating lists you can add to or reorder on the fly, and two-way sync between your browser and the `.html` file on disk.

---

## One HTML File, Shared by Humans & AI Agents

Humans prefer interacting with visual controls in the browser (and writing clean, readable HTML without boilerplate); AI agents prefer reading and updating structured JSON on disk. `naizo.js` connects both inside a single `.html` file:

1. **Edit in Your Browser:** Type into headings, form inputs, notes, or interactive checklists just like any web app. Every change is saved immediately in the browser so you never lose work when reloading the tab.
2. **Clean Built-In Data (`#naizodb`):** Instead of scattering state across noisy HTML attributes, your layout stays clean in `<body>` while your data lives in a structured JSON block (`#naizodb`) in `<head>` — easy for humans to inspect and effortless for AI agents to read or edit.
3. **Saved Straight to Your File:** Click the status pill in the bottom-right corner (or press `⌘S` / `Ctrl+S`) once to link your local `.html` file. From then on, saving writes your updated data directly back into that file on your computer — no shortcuts to memorize, clean `git diff` history, and one self-contained file.
4. **Live Co-Editing with AI Agents:** While your file is linked, you and your AI agent (Claude Code, Cursor, Antigravity, Codex, or Gemini CLI) can work on it together — even checking off or editing different items in the same list at the same time. When the agent updates the file on disk, your open browser tab merges the changes automatically within ~2 seconds without interrupting what you are typing.

<p align="center">
  <img src="docs/design/human-ai-sync-flow.svg" alt="How a human in the browser and an AI agent on disk co-edit one single .html file via #naizodb" width="100%" />
</p>

<details>
<summary><strong>Under the Hood</strong> — Technical architecture & sync guarantees</summary>

- **Template vs. Data:** `<script id="naizodb" type="application/json">` holds 2-space-indented JSON (`{ _meta, fields, lists, custom }` with `<` escaped as `\u003c`). `<body>` acts as the template; form attributes (`value`, `checked`, `selected`) are baked into HTML only when exporting a standalone snapshot (`Naizo.exportHTML()` / `⬇ Save to PC`).
- **Surgical Disk Writes & Safe Linking:** In Chromium browsers with the File System Access API (Chrome, Edge, Arc, and Opera out of the box, or Brave with `brave://flags/#file-system-access-api` enabled), linking a local file stores the handle in IndexedDB (`NaizoDB_Handles`) and surgically replaces only the live `<script id="naizodb">` block on disk — skipping no-op writes so file timestamps stay untouched when data is unchanged, preserving HTML comments, and asking for confirmation if you accidentally pick a different existing `#naizodb` app file. Runtime DOM mutations from third-party libraries (Tailwind CDN, Lucide, Mermaid) never pollute your source file.
- **3-Way Key & Per-Item List Merge:** A lightweight ~2 s `file.lastModified` watcher (plus tab-focus and pre-write checks) compares per-key and per-item `fnv1a:` hashes across `fields`, `lists`, and `custom`. Unrelated top-level edits and concurrent edits to different list items (by unique primitive `id` or unshifted checklist rows and appends) merge cleanly in place while keeping focus and cursor position on `document.activeElement`; same-field or same-item collisions (and full-database `naizo-get` replacements) are backed up to `localStorage` with a 1-click `↺ Restore` button in the status pill. If an external edit writes malformed JSON to `#naizodb` on disk, automatic disk writes pause immediately (`Invalid #naizodb JSON` + `Repair JSON`) with a raw text backup and recover automatically once valid JSON is restored on disk.
- **Pass-Through Data Safety:** Unbound fields, unbound lists, and extra list-item properties (such as `id`, `createdAt`, or custom metadata) are preserved in the in-memory store and per-row `WeakMap` so agent-authored data is never dropped when a human edits the UI.

</details>

---

## Inspiration

`naizo.js` grew out of two ideas:

- **[The Unreasonable Effectiveness of HTML](https://claude.dev/blog/using-claude-code-the-unreasonable-effectiveness-of-html/):** At first, replacing Markdown with HTML felt backwards — raw HTML is noisy to read and tedious to edit by hand, whereas Markdown makes jotting down quick notes effortless. The real friction with HTML wasn't rendering it; it was **persisting edits** without hand-editing tags or asking an AI agent for every small tweak. That sparked the core idea: _what if a self-contained HTML file could save its own state and act like a lightweight app?_
- **[htmx](https://htmx.org/):** Proof that a tiny, flexible library — just one `<script>` tag and a few declarative attributes — can give plain HTML superpowers. Where `htmx` connects HTML to backends, `naizo.js` turns HTML into a self-persisting document synced between your browser and AI agents on disk.

---

## Quick Start

**Easy for humans to write by hand, and effortless for AI agents to generate.** No Node.js, bundler, backend server, or custom JavaScript is required — ~90% of pages (plans, specs, guides, forms, tabs, accordions, and checklists) work with **zero `<script>` tags in `<body>`**:

1. **Embed `#naizodb`:** Set `naizo-id="..."` on `<html>` (so multiple local files never mix up their browser storage) and place `<script id="naizodb" type="application/json">` + the `naizo.js` script tag inside `<head>`.
2. **Bind Your HTML:** Add `naizo="key"` to fields you want to persist and `naizo-list="name"` + `<template naizo-template>` (`naizo-item`) to repeating lists in `<body>`.
3. **Link & Save:** Open the `.html` file in your browser and click the bottom-right status pill (or press `⌘S` / `Ctrl+S`) to link it on disk — or click **`⬇ Save to PC`** when viewing a hosted page online.

### Option 1: Start Empty (`{}`) — Fastest for Hand-Written & Simple Pages

Start with `<script id="naizodb" type="application/json">{}</script>` and write your initial values directly in HTML. On boot, `naizo.js` automatically seeds `fields` and `lists` from your `<body>` defaults (so you never type values twice while keeping `naizo="key"` explicit) and formats `#naizodb` cleanly when you save:

```html
<!doctype html>
<html lang="en" naizo-id="quick-notes">
  <head>
    <meta charset="UTF-8" />
    <title>Quick Notes</title>
    <script id="naizodb" type="application/json">
      {}
    </script>
    <script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.min.js" defer></script>
  </head>
  <body>
    <h1 contenteditable="true" naizo="title">Quick Notes</h1>

    <label>
      Owner
      <input type="text" naizo="owner" value="Alex" />
    </label>

    <details naizo="notes_open" open>
      <summary>Session Notes</summary>
      <label><textarea naizo="notes" rows="3">Draft key ideas here.</textarea></label>
    </details>
  </body>
</html>
```

### Option 2: Pre-Populate Structured JSON — Best for Repeating Lists & AI Workflows

When seeding multi-row `<template naizo-template>` lists (with `0` duplicated item shells in `<body>`) or co-editing structured data with AI agents on disk, place initial data directly inside `#naizodb`:

```html
<!doctype html>
<html lang="en" naizo-id="launch-plan">
  <head>
    <meta charset="UTF-8" />
    <title>My Project Plan</title>

    <!-- 1. Built-in JSON database (#naizodb) -->
    <script id="naizodb" type="application/json">
      {
        "_meta": {},
        "fields": {
          "title": "Launch Plan",
          "notes": "Outline key milestones and open questions."
        },
        "lists": {
          "tasks": [
            { "done": true, "task": "Draft initial specification" },
            { "done": false, "task": "Review edge cases with the team" }
          ]
        },
        "custom": {}
      }
    </script>

    <!-- 2. Load naizo.js -->
    <script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.js" defer></script>
  </head>
  <body>
    <!-- 3. Bind fields with naizo="key" and repeating lists with naizo-list="name" -->
    <h1 contenteditable="true" naizo="title">Launch Plan</h1>

    <label>
      Notes
      <textarea naizo="notes" rows="3"></textarea>
    </label>

    <div naizo-list="tasks">
      <template naizo-template>
        <div naizo-item>
          <label><input type="checkbox" naizo="done" /></label>
          <label><input type="text" naizo="task" placeholder="Describe task..." /></label>
        </div>
      </template>
    </div>
  </body>
</html>
```

### Ways to Load `naizo.js`

```html
<!-- jsDelivr CDN (readable bundle) -->
<script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.js" defer></script>

<!-- Prebuilt minified bundle (~28.2 KB gzipped, works on either CDN) -->
<script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.min.js" defer></script>

<!-- unpkg CDN (readable bundle) -->
<script src="https://unpkg.com/naizojs@latest/dist/naizo.js" defer></script>

<!-- Offline / local copy -->
<script src="./dist/naizo.js" defer></script>
```

Both CDNs serve the published `naizojs` npm package (`@latest` follows new releases automatically; replace `@latest` with a specific version tag to pin a fixed version). See the [Usage Reference](docs/USAGE.md) for complete authoring patterns and the [Publishing Guide](docs/PUBLISHING.md#cdn-urls-and-automatic-updates) for CDN caching details.

---

## Starter App Blueprints

**Ready-to-use single-file HTML applications.** Because `<body>` is standard HTML, CSS, and JavaScript and `#naizodb` stores arbitrary JSON (`fields`, `lists`, `custom`), you can build everything from simple checklists to multi-pane studios. Open any blueprint in [`examples/`](examples/) to try it online, or click **`⬇ Save to PC`** in the status pill to use and customize it on your computer:

| Template                                                 | What It Demonstrates                                                                                                                                                                                                                                                                        |
| :------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **[`examples/starter.html`](examples/starter.html)**     | **Project Specification & Milestones** — Minimal spec sheet with an editable heading, owner and status fields, summary textarea, and repeating milestone checklist.                                                                                                                         |
| **[`examples/checklist.html`](examples/checklist.html)** | **Release Verification Checklist** — Pre-release sign-off sheet with reviewer metadata, environment dropdown, release readiness toggle, prioritized checks, and blocker notes.                                                                                                              |
| **[`examples/notes.html`](examples/notes.html)**         | **Master–Detail Engineering Notebook** — Zero-DOM-wipe multi-note workspace on `[naizo-list="notes"]` with sidebar search, category filtering, pinning, live word/task counters, and `Alt+N` / `Alt+↑/↓` navigation.                                                                        |
| **[`examples/inventory.html`](examples/inventory.html)** | **Asset & Inventory Studio** — Filterable card grid with custom per-card JSON key-value properties (pass-through keys), `<dialog>` modals, dynamic location filter options, and live KPI summaries.                                                                                         |
| **[`examples/weather.html`](examples/weather.html)**     | **Outing & Weather Route Planner** — Interactive OpenLayers topo/satellite/GSI map, multi-provider hourly weather forecast cards with day-to-night sky slider, persisted `[naizo-list="route"]` itinerary with 1-click clear/undo, and declarative `naizo-get` / `naizo-post` webhook sync. |

---

## AI Agent Skill (`skills/naizo/SKILL.md`)

Want your AI coding agent (Claude Code, Antigravity, Cursor, GitHub Copilot, Gemini CLI, or Codex) to automatically generate self-saving `naizo.js` HTML apps and co-edit `#naizodb` on disk? Install the complete `naizo/` skill bundle ([`skills/naizo/SKILL.md`](skills/naizo/SKILL.md) + [`skills/naizo/references/`](skills/naizo/references/)) using any of these four methods:

```bash
# 1. GitHub CLI (gh v2.90+ — installs full naizo/ bundle from the latest published release)
gh skill install nickosh/naizo naizo

# 2. npm Skills CLI (npx skills — installs full naizo/ bundle)
npx skills add nickosh/naizo --skill naizo

# 3. Terminal curl + tar (zero CLI dependencies — Antigravity, Cursor, Codex, Gemini CLI / Claude Code)
mkdir -p .agents/skills && curl -fsSL https://naizo.js.org/naizo-skill.tar.gz | tar -xz -C .agents/skills
mkdir -p .claude/skills && curl -fsSL https://naizo.js.org/naizo-skill.tar.gz | tar -xz -C .claude/skills
```

- **4. Manual Download (no terminal required):** Download **[`naizo-skill.zip`](https://naizo.js.org/naizo-skill.zip)**, unzip it, and place the `naizo/` folder (`SKILL.md` + `references/`) into your project's `.agents/skills/naizo/` or `.claude/skills/naizo/` directory (or globally into `~/.agents/skills/naizo/` or `~/.claude/skills/naizo/`).

The bundle keeps `SKILL.md` compact (`~21 KB`, focused on the Zero-JS Golden Path) and loads progressive-disclosure references only when needed: [`advanced-api.md`](skills/naizo/references/advanced-api.md), [`blueprints.md`](skills/naizo/references/blueprints.md), and five topic-domain **Cookbook guides** ([`skills/naizo/references/cookbook/`](skills/naizo/references/cookbook/) — `external-libraries.md`, `media-and-motion.md`, `forms-and-layouts.md`, `data-and-apis.md`, and `cli-and-testing.md`).

### Experimental / In-Development (`main` Branch)

To preview unreleased features on `main` before the next tagged release is published, pair the in-development `dist/naizo.js` bundle with the `@main` skill bundle (note: `main` is under active development and may contain experimental or not-yet-released changes):

```html
<!-- In-development runtime directly from main (or local ./dist/naizo.js from a main checkout) -->
<script src="https://cdn.jsdelivr.net/gh/nickosh/naizo@main/dist/naizo.js" defer></script>
```

```bash
# In-development full naizo/ skill bundle from main
gh skill install nickosh/naizo naizo@main
npx skills add nickosh/naizo@main --skill naizo
mkdir -p .agents/skills && curl -fsSL https://codeload.github.com/nickosh/naizo/tar.gz/refs/heads/main | tar -xz --strip-components=2 -C .agents/skills naizo-main/skills/naizo
```

---

## Declarative HTML Attributes & `window.Naizo` API

**Start on the Zero-JS Golden Path; opt into JavaScript or HTTP attributes only when building custom interactive apps.** Every attribute supports both concise **`naizo` / `naizo-*`** syntax and HTML5-compliant **`data-naizo` / `data-naizo-*`** aliases (for example, `naizo="key"` or `data-naizo="key"`).

### Tier 1: Golden Path — Zero Custom JavaScript (Default for ~90% of Pages)

Standard guides, specs, forms, tabs, accordions, and checklists need **zero `<script>` tags in `<body>`** (and never need `Naizo.init()`, `Naizo.ready()`, or `window.Naizo.*` calls). Pair these core attributes with native HTML5 + CSS — such as `<details naizo="open_state" open>` for accordions, `<span naizo="key">` for live text mirrors, and `<input type="radio" name="view_tab" value="board" naizo="active_tab">` + pure CSS `.tabs-root:has(input[name="view_tab"][value="board"]:checked)` for persisted tabs:

| Attribute (or `data-*`) | Target Element                                                              | Behavior                                                                                                                                                                                                       |
| ----------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `naizo="key"`           | `<input>`, `<textarea>`, `<select>`, `<details>`, `[contenteditable]`, leaf | Binds element state to `fields["key"]` (or item property inside `[naizo-item]`); plain-text leaf elements (`<span>`, `<h3>`) mirror sibling controls live, and blank single `<select>` values stay unselected. |
| `naizo-list="name"`     | `<div>`, `<ul>`, `<tbody>`                                                  | Declares a repeating list bound to `lists["name"]` and appends `+ Add Item`.                                                                                                                                   |
| `naizo-item`            | Direct child of `[naizo-list]`                                              | Marks a repeating row/card with hover `↑ ↓ ×` controls and `WeakMap` pass-through keys.                                                                                                                        |
| `naizo-template`        | `<template>` in list                                                        | Explicit blueprint for list items (recommended with `0` static item shells in `<body>`; auto-inferred from first item when omitted).                                                                           |
| `naizo-add="name"`      | `<button>`                                                                  | Appends a new blank item to `[naizo-list="name"]`.                                                                                                                                                             |
| `naizo-remove`          | `<button>` in item                                                          | Removes the enclosing `[naizo-item]` row.                                                                                                                                                                      |
| `naizo-move="up\|down"` | `<button>` in item                                                          | Moves the enclosing `[naizo-item]` row up or down.                                                                                                                                                             |
| `naizo-no-controls`     | `[naizo-list]`                                                              | Disables automatic injection of `+ Add Item` and row toolbars.                                                                                                                                                 |
| `naizo-ignore`          | Any element                                                                 | Excludes element/subtree from state binding while preserving it in exported HTML.                                                                                                                              |
| `naizo-strip`           | Any element                                                                 | Excludes element/subtree from state binding and strips it from auto-templates and exported/downloaded HTML (`⬇ Save to PC`).                                                                                   |
| `naizo-id="scope"`      | `<html>` or `<body>`                                                        | Document scope identifier to isolate storage keys and linked file handles across local files.                                                                                                                  |

### Tier 2: Advanced & Opt-In — Mini-API Client, Pill Customization, & `window.Naizo` API

Reach for these opt-in attributes and programmatic methods only when connecting to live HTTP APIs/webhooks, customizing Status Pill placement/visibility, or building custom JavaScript widgets (such as master–detail notebooks, canvas charts, or filterable studios):

| Attribute (or `data-*`)             | Target Element                    | Behavior                                                                                                                              |
| ----------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `naizo-get="url"`                   | `<button>`, `<a>`, or any element | Fetches JSON or text via `GET` and routes the result via `naizo-into` (or hydrates `#naizodb` when `naizo-into` is omitted).          |
| `naizo-post="url"`                  | `<button>` or any element         | Sends a CORS-safelisted `text/plain;charset=UTF-8` JSON `POST` payload (fire-and-forget unless `naizo-into` is set).                  |
| `naizo-into="target"`               | With `naizo-get` / `naizo-post`   | Routes response into `field:<key>`, `list:<name>`, `custom:<key>`, `db`, or a DOM-only `#selector` (`textContent`).                   |
| `naizo-path="a.b.0"`                | With `naizo-get` / `naizo-post`   | Extracts a nested property or array index from parsed JSON using `Object.hasOwn()` at each step.                                      |
| `naizo-body="source"`               | With `naizo-post`                 | Selects outgoing `POST` payload: `db` (default), `fields`, `custom`, `list:<name>`, or `field:<key>`.                                 |
| `naizo-trigger="click\|init\|load"` | With `naizo-get` / `naizo-post`   | Fires on `click` (default), `init` (boot only when target is empty), or `load` (every boot).                                          |
| `naizo-cors="no-cors"`              | With `naizo-post`                 | Enables opaque fire-and-forget webhook delivery when `naizo-into` is omitted.                                                         |
| `naizo-mode="online\|local\|auto"`  | `<html>` or `<body>`              | Overrides automatic Local Mode vs. Online Mode detection.                                                                             |
| `naizo-pill-corner="corner"`        | `<html>` or `<body>`              | Sets the Status Pill's initial corner (`bottom-right` default, `bottom-left`, `top-right`, or `top-left`) before user drag.           |
| `naizo-no-pill`                     | `<html>` or `<body>`              | Hides the floating Status Pill while keeping `localStorage`, live file sync, and `⌘S` / `Ctrl+S` saving active (`="false"` opts out). |
| `naizo-manual`                      | `<html>`, `<body>`, or `<script>` | Manual-boot escape hatch: opts out of automatic boot so custom ESM/framework setups can call `await Naizo.init()` explicitly.         |

```javascript
// Opt-in Programmatic JavaScript API (window.Naizo / window.NaizoDB)
// In custom <script> blocks, attach window listeners first, then call window.Naizo?.ready(...)
function syncCustomUi() {
  const rps = Naizo.get('rateLimitRps') ?? 120;
  // Update custom [naizo-ignore] UI here (Naizo.ready runs synchronously if already hydrated, or once on boot)
}
window.addEventListener('naizo:hydrate', syncCustomUi);
window.addEventListener('naizo:change', syncCustomUi);
window.Naizo?.ready(syncCustomUi);

Naizo.get('rateLimitRps');
Naizo.set('rateLimitRps', 250);
Naizo.delete('oldKey');
Naizo.getField('owner');
Naizo.setField('owner', 'Kenji');
Naizo.deleteField('flag');

Naizo.getList('tasks');
Naizo.setList('tasks', [{ done: false, title: 'Synced from API', priority: 'High' }]);
Naizo.addItem('tasks', { done: false, title: 'Ship', priority: 'High' });
Naizo.updateItem('tasks', 0, { done: true });
Naizo.moveItem('tasks', 1, 0);
Naizo.removeItem('tasks', 2);

Naizo.batch(() => {
  Naizo.updateItem('tasks', 0, { done: true });
  Naizo.set('rateLimitRps', 300);
}); // Optional second arg: { silent?: boolean, deferPersist?: boolean }

const res = await Naizo.fetch('https://api.example.com/tasks', { into: 'list:tasks' });
Naizo.bind(rootEl);
await Naizo.save();
Naizo.reset();
await Naizo.link();
await Naizo.unlink();
await Naizo.copyJSON();
const html = Naizo.exportHTML();
const portable = Naizo.downloadHTML('app.html');

// Events: 'naizo:hydrate', 'naizo:change', 'naizo:item', 'naizo:fetch'
```

<details>
<summary><strong>For Developers</strong> — Boot Timing, Batching, Events, &amp; Form Binding Notes</summary>

- **Safe boot timing with `<script defer>` (`window.Naizo?.ready`):** In HTML5, plain `<script>` blocks in `<body>` run while the page is still parsing (before `<script defer>` executes `naizo.js`), whereas `<script type="module">` blocks run after `<script defer>` has already finished initial hydration (and `DOMContentLoaded` also fires after hydration). Register `window.addEventListener('naizo:hydrate', syncUi)` and `window.addEventListener('naizo:change', syncUi)` first, followed by `window.Naizo?.ready(syncUi)` — `Naizo.ready` runs immediately if already hydrated or once when hydration finishes, working cleanly across plain `<script>`, `<script type="module">`, and offline/sandboxed previewers without `ReferenceError`s.
- **Synchronous batching (`Naizo.batch`):** `Naizo.batch(fn, options?)` (nestable) updates the in-memory store and bound DOM elements synchronously inside `fn()` while coalescing persistence and change notifications into a single exit pass (`{ scope: 'batch', action: 'batch', source: 'api', db }`). Pass `{ silent: true }` to suppress the outgoing `naizo:change` event for derived writes, or `{ deferPersist: true }` during 60fps slider/canvas scrubs to debounce `#naizodb` serialization (`150 ms`, still flushed immediately on `Naizo.save()`, `Naizo.exportHTML()`, `Naizo.downloadHTML()`, `Naizo.copyJSON()`, `⌘S` / `Ctrl+S`, and tab hide).
- **`naizo:change` payloads & FIFO non-reentrant queueing:** Both user DOM edits and programmatic `Naizo.*` mutations include `source: 'dom' | 'api'` on `e.detail`, and user edits inside `[naizo-item]` emit `{ scope: 'lists', action: 'update', list, index, key, value, source: 'dom', db }` matching `Naizo.updateItem()`. Calling `Naizo.*` setters inside a `naizo:change` listener enqueues follow-up `naizo:change` events in FIFO order and drains them sequentially after the active listener returns (capped at 10 passes with a console warning on runaway cycles) instead of recursing mid-render.
- **Plain-text mirroring & blank `<select>` state:** Passive plain-text leaves (`<span naizo="name">`, `<h3 naizo="name">`) mirror sibling interactive controls via `textContent` and never overwrite an `<input>`/`<select>`/`<textarea>` default or `<form>` reset value regardless of DOM order. Single `<select naizo="key">` controls hydrated with `""` or `null` when no `<option value="">` exists render visibly unselected (`selectedIndex = -1`) without a false warning while preserving `""` in `#naizodb` (add `<option value="">` for explicit nullable choices; `<select>` always stores strings).

</details>

See [docs/USAGE.md](docs/USAGE.md) for the complete API, event payloads, and architectural recipes.

---

## Browser & Mode Capability Matrix

**One HTML file that adapts to where you open it.** Whether you open a `.html` file directly from your computer or visit it on the web, `naizo.js` automatically chooses the right way to save your work and displays a small frosted-glass **Status Pill** in the corner of the screen (which you can **drag to any of the 4 screen corners** — it snaps into place and remembers your preferred corner automatically):

| Where You Open the File                                                                     | Status Pill (`#dot` Crest & `1..6` Buttons)                                                                          | How Your Changes Are Saved                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| :------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **On Your Computer (Live File Sync)**<br>Chrome, Edge, Arc, Opera (`file://` / `localhost`) | Amber `Browser Cache · Not Linked`<br>↓ _after linking_<br>Green `Synced to Disk`                                    | Press `⌘S` / `Ctrl+S` (or click **Link Disk**) once to connect your `.html` file. _(Your OS Save dialog asks **"Replace?"** once because browser security requires your confirmation to grant write access so `naizo.js` can update `#naizodb` in place.)_ Before linking a local file, **Reset** clears temporary browser edits; once linked, every edit saves straight into that file and AI agent edits (including different rows in the same list) merge live within ~2 seconds. |
| **On Your Computer (Brave)**<br>Brave (`file://` / `localhost`)                             | Amber `Browser Cache · Not Linked`<br>↓ _with flag enabled_<br>Green `Synced to Disk`                                | Brave disables the File System Access API by default — enable `brave://flags/#file-system-access-api` once and relaunch for live two-way `.html` file sync just like Chrome; otherwise, Brave saves in `localStorage` and uses the downloaded `.html` (`⌘S` / **Link Disk**) + `📋 Copy JSON` loop.                                                                                                                                                                                  |
| **On Your Computer (Safari & Firefox)**<br>Safari & Firefox (`file://` / `localhost`)       | Amber `Browser Cache · Not Linked`<br>Buttons: **Link Disk** (downloads updated `.html`) · **Copy JSON** · **Reset** | Edits save immediately in your browser (`localStorage`). Because Safari and Firefox do not support direct in-place file writing yet, pressing `⌘S` / `Ctrl+S` (or clicking **Link Disk** / `⬇ Save to PC`) downloads an updated `.html` copy (flashing `✓ Downloaded HTML Snapshot` while keeping the crest Amber), `📋 Copy JSON` copies `#naizodb` to hand edits back to AI agents, and **Reset** clears browser-cached edits back to initial state.                               |
| **On the Web (Hosted Page)**<br>All modern browsers on GitHub Pages or `https://`           | Green `Saved in Browser`<br>Buttons: **Save to PC** · **Copy JSON** · **Reset**                                      | Your edits save immediately in your browser (`localStorage`) so you can experiment freely. Click **`⬇ Save to PC`** anytime to download your customized `.html` file to your computer, or click **Reset** to return the page to its original published state.                                                                                                                                                                                                                        |

> **Local files vs. live-reload dev servers:** Open `.html` files directly via `file://` or serve them with a plain non-watching static server (`python3 -m http.server`, `npx serve`). Avoid file-watching live-reload dev servers (**Vite**, **VS Code Live Server**, **BrowserSync**) while a file is linked to disk — every surgical `#naizodb` save updates the `.html` file on disk and causes live-reload watchers to refresh the page in a loop.

---

### Status Pill, Action Buttons (`1..6`), `#dot` Logo States, & `#net` Network Indicator

<p align="center">
  <img src="docs/design/status-crest-animations.svg" alt="naizo.js live Status Pill crest and network globe animations" width="100%" />
</p>

Hover over any icon in the frosted-glass Status Pill to see its plain-English label:

#### 1. What the Status Crest (`丸に三つ石` / `品`) Means

The leftmost icon in the pill is the **_Maru ni Mitsuishi_ (`丸に三つ石` / `品`)** crest — an outer circle representing your self-contained `.html` file and three inner stones representing its data, logic, and view. It stays calm at rest and animates **only when something is happening**:

| Crest State & Color        | Hover Label                               | What It Means in Plain English                                                                                                                                                                                                                                                                  |
| :------------------------- | :---------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Green · Calm**           | `Synced to Disk` / `Saved in Browser`     | Everything is saved and up to date (written to your linked `.html` file on your computer, or saved in your browser on a hosted web page).                                                                                                                                                       |
| **Green · Heartbeat**      | `Saving...`                               | Writing your latest changes into the linked `.html` file right now. Each of the 3 inner stones pulses in a clockwise wave and gently pushes the outer circle outward for one full beat.                                                                                                         |
| **Amber · Calm**           | `Browser Cache · Not Linked`              | Your edits are safely remembered in this browser tab, but not yet connected to the `.html` file on your computer. Click **Link Disk** (or press `⌘S` / `Ctrl+S`) to connect your file.                                                                                                          |
| **Amber · Wave Pulse**     | `Resume Disk Sync`                        | You reopened a file that was linked earlier, and your browser needs a 1-click confirmation to keep writing to disk. Click **Resume Disk Sync** (or press `⌘S` / `Ctrl+S`).                                                                                                                      |
| **Amber · Conflict Clash** | `External Disk Edit · Conflict Backed Up` | You and an AI agent (or text editor) changed the exact same field or list item at the same time (edits to different fields or different checklist/`id` items merge automatically). The file's newest version is shown, and your browser version was saved — click **Restore Backup** to undo.   |
| **Red · Sync Pulse**       | `Invalid #naizodb JSON`                   | Someone (or an external tool) saved a syntax error in `#naizodb` — either on startup or while live-linked. Automatic disk saving pauses immediately (backing up the raw text) so your file is never damaged — fix the typo on disk to auto-recover, or click **Repair JSON** to fix in 1 click. |

#### 2. What Each Button (`1..6` Left to Right) & the Network Globe (`#net`) Do

<p align="center">
  <img src="docs/design/status-pill-anatomy.svg" alt="Visual anatomy of the naizo.js Status Pill: Maru ni Mitsuishi crest, 1 to 6 action buttons, rightmost #net network globe, and 4-corner snap drag" width="100%" />
</p>

Buttons appear only when they are relevant and always stay in the same **left-to-right order**:

1. **Link Disk (`⌘S` / `Ctrl+S`) / Unlink Disk** _(Chain Link / Slashed Chain Link)_ — Connects your open browser tab to the `.html` file on your computer so every edit saves straight into the file (confirming first if you accidentally pick an unrelated existing `#naizodb` file). Once connected, this same first slot becomes **Unlink Disk** (`× Unlink`) in case you want to disconnect.
2. **Save to PC** _(Download Tray — `⬇ Save to PC`)_ — Shown when viewing an app online (`https://`). Downloads a complete, self-contained `.html` copy to your computer with all your current changes included.
3. **Copy JSON** _(Copy Squares → Green Checkmark `✓ Copied`)_ — Always available. Copies the page's built-in JSON data (`#naizodb`) to your clipboard so you can paste it into an AI chat or another file.
4. **Repair JSON** _(Amber Wrench — `↺ Repair`)_ — Appears if the file's `#naizodb` JSON data has a syntax error (on startup or from an external edit on disk). Clicking it rebuilds clean, valid JSON from what is currently on screen so saving can resume safely.
5. **Restore Backup** _(Amber History Clock-Undo — `↺ Restore`)_ — Appears whenever a backup is available (after a simultaneous edit conflict, a full-database fetch replacement, or clicking **Reset** before linking). Restores your previous browser version in 1 click. When you connect a local file via **Link Disk**, any temporary pre-link **Reset** backup clears automatically alongside **Reset** so your linked file starts with a clean slate — while genuine edit conflicts always keep **Restore Backup** available.
6. **Reset to Initial State** _(Red Eraser — `↺ Reset`, always the last action button)_ — Shown on hosted web pages and before linking a local file whenever you make edits in browser storage. Asks for confirmation (_"Reset app to initial state?"_), saves a backup under **Restore Backup** just in case, and returns the page to its initial state (hiding automatically once a local file is linked to disk).

- **Network Globe (`#net` — Rightmost Wired Globe):** Appears at the far right of the pill only on pages that connect to live web APIs or webhooks — showing **Calm Green (`API Idle`)** when ready, **Sweeping Green Wave (`API Active`)** while fetching or sending data, or **Pulsing Red (`API Request Failed · Click to Clear`)** if a request could not reach the server (the red alert stays visible even if later requests succeed, until you click the globe to clear it or refresh the page).

<details>
<summary><strong>For Developers</strong> — Browsers, Live-Reload Servers, Network Rules, &amp; Storage Keys</summary>

- **Browser file-sync details (`Chrome`, `Edge`, `Arc`, `Opera` vs. `Brave` vs. `Safari` / `Firefox`):** Linking calls `showSaveFilePicker()` with URL-decoded filenames so a single `⌘S` / `Ctrl+S` gesture grants read-write access without losing user activation; the OS Save dialog asks _"Replace?"_ once because browser security requires explicit confirmation to write back into an existing file in place (saving to a new empty `"Save As"` file or a renamed copy of the same app never nags, while picking a different existing `#naizodb` app asks for confirmation before overwriting). On first-time linking, stale pre-link scratch backups (`naizodb_backup_<key>` from an unlinked **Reset** or fetch) clear automatically alongside **Reset** while preserving active boot conflicts, link-time/post-link disk collisions, and **Resume Disk Sync** backups. Brave disables `showSaveFilePicker` by default behind `brave://flags/#file-system-access-api`; until enabled, Brave uses the same `localStorage` + downloaded `.html` (`⌘S` / `⬇ Save to PC`) + `📋 Copy JSON` workflow as Safari and Firefox.
- **Avoid file-watching live-reload servers (`Vite`, `VS Code Live Server`, `BrowserSync`):** File-watching dev servers trigger a full browser reload every time `naizo.js` writes `<script id="naizodb">` to disk, creating a save-reload loop and dropping `file://` transient file-handle permissions. Open local `.html` files directly via `file://` or serve them with a plain non-watching static server (`python3 -m http.server`, `npx serve`).
- **Local Mode vs. Online Mode API persistence (`naizo-get` / `naizo-post` / `Naizo.fetch`):** In Local Mode, fetched data writes into `localStorage` and surgically into `<script id="naizodb">` on disk when linked so CLI AI agents immediately see remote data (`file://` sends `Origin: null` and requires `Access-Control-Allow-Origin: *` to read responses, or `naizo-cors="no-cors"` for blind `POST` webhooks). In Online Mode, relative `./data.json` URLs work out of the box and fetched state is baked into `⬇ Save to PC` downloads (`Naizo.downloadHTML()`).
- **Inspecting network errors (`#net`):** When `#net` pulses red (`API request failed`), open your browser's **DevTools → Network** tab to inspect HTTP status codes, CORS headers, and request/response payloads directly (`naizo.js` intentionally omits a built-in network inspector so the runtime stays lightweight).
- **Hiding the Status Pill (`naizo-no-pill` / `data-naizo-no-pill` & `Naizo.link()`):** Add `naizo-no-pill` (or `data-naizo-no-pill`; set `="false"` to re-enable, with `<body>` overriding `<html>`) on `<html>` or `<body>` for kiosk views, printable reports, embedded iframes, or custom toolbars. List styles, `localStorage`, live ~2 s file watching, and **`⌘S` / `Ctrl+S`** disk linking and saving stay active, `naizo-no-pill` is preserved on HTML export/download, and malformed `<script id="naizodb">` JSON logs a browser console warning explaining how to reveal **Repair JSON**. For Local Mode apps without the pill, include a small `⌘S` / `Ctrl+S` hint or a custom `<button type="button" onclick="Naizo.link()">Link Disk</button>` control (`await Naizo.link()` resolves `true` once linked and saved to disk).
- **Initial corner & 4-corner persistence (`naizo-pill-corner` / `data-naizo-pill-corner` & `naizodb_ui_<key>`):** Set `naizo-pill-corner="bottom-left"` (or `data-naizo-pill-corner`; accepts `bottom-right`, `bottom-left`, `top-right`, `top-left`, with `<body>` overriding `<html>` and preserved across HTML export/download) to choose the initial corner before user drag — for example, when your layout docks fixed controls in `bottom-right`. Once dragged, the user's snapped corner in `localStorage` (`naizodb_ui_<key>`) takes priority without touching `<script id="naizodb">` or dirtying `git diff`. See [docs/USAGE.md](docs/USAGE.md) for the complete technical reference.

</details>

---

## How `naizo.js` Compares

Several tools explore reactive HTML, declarative persistence, or self-saving single-file apps, but each targets a different layer of the stack:

| Feature / Tool                        | **`naizo.js`**                                                | **[ClayJS](https://clayjs.com/) / [HyperclayJS](https://hyperclayjs.com/)** | **[Bento](https://bento.page/) (`.bento.html`)**     | **[Mavo](https://mavo.io/)**                   | **[Alpine.js](https://alpinejs.dev/) + `$persist`** | **[TiddlyWiki](https://tiddlywiki.com/) / [Feather Wiki](https://feather.wiki/)** | **[LOCAMO](https://github.com/DaiAoki/locamo)**             |
| :------------------------------------ | :------------------------------------------------------------ | :-------------------------------------------------------------------------- | :--------------------------------------------------- | :--------------------------------------------- | :-------------------------------------------------- | :-------------------------------------------------------------------------------- | :---------------------------------------------------------- |
| **Primary Goal**                      | Drop-in script for custom HTML + AI agent sync                | Malleable HTML apps via save server / host                                  | Pre-built single-file office apps (Slides, etc.)     | Declarative CRUD web apps from HTML            | General frontend reactivity + `localStorage`        | Standalone single-file personal wiki                                              | Ready-to-use single-file memo app for humans & AI agents    |
| **Works on Arbitrary Custom HTML**    | **Yes** (any `.html` file)                                    | **Yes**                                                                     | No (fixed app shells)                                | **Yes**                                        | **Yes**                                             | No (wiki UI / tiddlers)                                                           | No (fixed memo app UI)                                      |
| **Canonical In-File JSON (`<head>`)** | **Yes** (`#naizodb` JSON; body is template, baked on export)  | Optional (`clay-data` / `live` plugin; DOM-first)                           | **Yes** (`#bento-doc` JSON)                          | No (external `.json` / cloud / `localStorage`) | No (`localStorage` only)                            | Internal tiddler store                                                            | **Yes** (`#app-data` JSON in `<body>`; `outerHTML` rewrite) |
| **Zero-Server Local Disk Save**       | **Yes** (surgical `#naizodb` File System API + HTML fallback) | Requires `POST /_/save` server or desktop app                               | **Yes** (File System Access API + download fallback) | No (cloud APIs or download)                    | No                                                  | Yes (via Saver plugins / download)                                                | **Yes** (`⌘S` File System Access API; Chromium only)        |
| **Two-Way Human ↔ AI Disk Sync**      | **Yes** (~2 s live watch + 3-way key/item merge + restore)    | Server ETag / 3-way `merge` plugin                                          | Manual reload / JSON replace                         | No                                             | No (`localStorage` masks disk edits)                | No                                                                                | Manual reload only (`⌘S` overwrites external disk edits)    |
| **Declarative List Repeater**         | **Yes** (`naizo-list` / `naizo-item`)                         | Basic (`add-from` / `add-to` template clone)                                | N/A                                                  | **Yes** (`mv-multiple`)                        | **Yes** (`x-for`)                                   | Wiki templates                                                                    | N/A (hardcoded page sidebar)                                |
| **Runtime Footprint (Gzip)**          | **~28.2 KB** (0 deps)                                         | ~3 KB loader + network plugins (~1 MB standalone)                           | ~700 KB bundled app                                  | ~60+ KB                                        | ~16 KB                                              | ~56 KB – 2+ MB                                                                    | ~5.5 KB bundled app (0 deps)                                |

---

## Contributing & Repository Development

If you are contributing to `naizo.js` itself (modifying `src/` or running the automated test suite), this repository uses the [Vite+ CLI](https://viteplus.dev/guide/global-cli) (`vp`):

```bash
vp install      # Install dependencies
vp pack         # Build dist/naizo.js, dist/naizo.min.js, dist/index.mjs, and dist/index.d.mts
vp test         # Run Vitest unit & DOM suite against built outputs
vp run test:e2e # Run real-browser Playwright E2E suite against built outputs
vp check        # Run Oxfmt, Oxlint, and type-checking together
vp dev          # Start the local playground dev server (http://localhost:3000)
```

See [AGENTS.md](AGENTS.md) for architecture and contributor conventions and [docs/PUBLISHING.md](docs/PUBLISHING.md) for release and npm publication workflows.

---

## License

MIT
