# Tier-2 Advanced API, HTTP Client, & Custom JS Patterns (`naizo.js`)

Read this reference **only** when building a **Tier-2 interactive application** that goes beyond zero-JS declarative inputs, `[naizo-list]` repeaters, `<details naizo="key">` accordions, and pure-CSS `:has()` tabs—for example: master–detail studios, canvas/chart dashboards, coupled 60fps range sliders, sub-arrays inside `[naizo-item]`, dynamic `<select>` option lists, custom pill-less persistence toolbars, or live HTTP/webhook integrations.

For standard guides, plans, checklists, forms, and tabs, stay on the **Tier-1 Zero-JS Golden Path** in [`../SKILL.md`](../SKILL.md) with **`0` `<script>` tags in `<body>`**.

---

## 1. Critical Tier-2 Boot-Timing Rule (`<script defer>` vs. Inline `<script>`)

When `<script src=".../naizo.min.js" defer></script>` loads in `<head>`:

- **Plain inline `<script>` in `<body>`** runs during HTML parsing _before_ deferred scripts execute—calling bare `Naizo.ready(syncUi)` throws `ReferenceError: Naizo is not defined`.
- **`<script type="module">` and `DOMContentLoaded` listeners** run _after_ `naizo.js` finishes synchronous boot hydration—registering `naizo:hydrate` inside `DOMContentLoaded` misses the initial boot event.

**Always attach `'naizo:hydrate'` and `'naizo:change'` listeners first at top level, followed by `window.Naizo?.ready(syncUi)`:**

```html
<script>
  function syncUi() {
    if (!window.Naizo) return;
    // Read Naizo.getField(...) / Naizo.getList(...) / Naizo.get(...) and update [naizo-ignore] DOM
  }

  // 1. Catch initial boot hydration (plain <script>) and all subsequent merges/edits/resets:
  window.addEventListener('naizo:hydrate', syncUi);
  window.addEventListener('naizo:change', syncUi);
  // 2. Run immediately if naizo.js already hydrated (e.g., <script type="module"> or dynamic load):
  window.Naizo?.ready(syncUi);
</script>
```

- Make custom `[naizo-ignore]` DOM enhancers idempotent across repeated `naizo:hydrate` and `naizo:change` passes (avoid bare `if (syncing) return;` guards, which drop queued updates under FIFO `naizo:change` dispatch), and match initial static `hidden` attributes in HTML to the initial `#naizodb` defaults.

---

## 2. Tier-2 Opt-In HTML Attributes

Both short `naizo-*` attributes and HTML5 `data-naizo-*` aliases are supported everywhere.

| Short Attribute                     | HTML5 `data-*` Alias                     | Placement                               | Behavior                                                                                                                                                                                                                                                                                                  |
| ----------------------------------- | ---------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `naizo-get="url"`                   | `data-naizo-get="url"`                   | `<button>`, `<a>`, or any element       | Fetches JSON or text via `GET` and routes `2xx` responses via `naizo-into` (defaults to `db` when `naizo-into` is omitted).                                                                                                                                                                               |
| `naizo-post="url"`                  | `data-naizo-post="url"`                  | `<button>` or any element               | Flushes pending edits and sends a CORS-safelisted `text/plain;charset=UTF-8` JSON `POST` (fire-and-forget unless `naizo-into` is set).                                                                                                                                                                    |
| `naizo-into="target"`               | `data-naizo-into="target"`               | Element with `naizo-get` / `naizo-post` | Routes response into `field:<key>`, `list:<name>` (`Naizo.setList`), `custom:<key>`, `db` (backs up any non-empty current `store` to `naizodb_backup_<key>` for 1-click `↺ Restore`), or DOM-only `#selector` (`textContent`, skipping `[naizo-ignore]` / `[naizo-strip]` subtrees).                      |
| `naizo-path="a.b.0"`                | `data-naizo-path="a.b.0"`                | Element with `naizo-get` / `naizo-post` | Extracts a nested property or array index from parsed JSON using `Object.hasOwn()` at each step.                                                                                                                                                                                                          |
| `naizo-body="source"`               | `data-naizo-body="source"`               | Element with `naizo-post`               | Selects outgoing `POST` payload: `db` (default), `fields`, `custom`, `list:<name>`, or `field:<key>`.                                                                                                                                                                                                     |
| `naizo-trigger="click\|init\|load"` | `data-naizo-trigger="click\|init\|load"` | Element with `naizo-get` / `naizo-post` | Fires on `click` (default), `init` (boot only when the target is empty—never overwrites user edits on reload), or `load` (every boot).                                                                                                                                                                    |
| `naizo-cors="no-cors"`              | `data-naizo-cors="no-cors"`              | Element with `naizo-post`               | Sends an opaque fire-and-forget webhook `POST` when `naizo-into` is omitted.                                                                                                                                                                                                                              |
| `naizo-mode="online\|local\|auto"`  | `data-naizo-mode="online\|local\|auto"`  | `<html>` or `<body>`                    | Overrides automatic Local Mode (`file://`, `localhost`, `127.0.0.1`, `.local`, or linked `fileHandle`) vs. Online Mode (`http(s)://` remote host) detection.                                                                                                                                              |
| `naizo-pill-corner="corner"`        | `data-naizo-pill-corner="corner"`        | `<html>` or `<body>`                    | Sets the initial Status Pill corner (`bottom-right` default, `bottom-left`, `top-right`, `top-left`; `<body>` overrides `<html>`) when `naizodb_ui_<key>` has no saved user-dragged corner yet; preserved across `exportHTML()` / `downloadHTML()`.                                                       |
| `naizo-no-pill`                     | `data-naizo-no-pill`                     | `<html>` or `<body>`                    | Hides `#__naizodb_host__` (`<body>` overrides `<html>`, and `="false"` opts out) while keeping `#__naizodb_styles__`, `localStorage`, live disk sync, `⌘S` / `Ctrl+S`, `console.warn` on malformed JSON, and export preservation. Only add when the user asks to hide the Status Pill or build custom UI. |
| `naizo-manual`                      | `data-naizo-manual`                      | `<html>`, `<body>`, or `<script>`       | Manual-boot escape hatch for custom test/SPA harnesses calling `await Naizo.init()` explicitly. Never add on normal pages.                                                                                                                                                                                |

---

## 3. Programmatic API (`window.Naizo` / `window.NaizoDB`) & Window Events

Every store read/write and bound-DOM update is **100% synchronous (`< 0.5 ms`)**. Only disk I/O (`save`, `link`, `unlink`), `copyJSON`, `fetch`, and `init` return Promises.

```javascript
// 1. Custom JSON State (db.custom — O(1) read-only live view on Naizo.get())
const activeId = Naizo.get('activeNoteId'); // Omit key to inspect full read-only NaizoDatabase view; never mutate returned objects/arrays in place
Naizo.set('activeNoteId', 'note-102'); // Validates finite JSON value and deep-clones into store
Naizo.delete('obsoleteKey');

// 2. Standalone Fields (db.fields)
const status = Naizo.getField('status');
Naizo.setField('status', 'Approved'); // Updates db.fields.status + all bound [naizo="status"] DOM nodes
Naizo.deleteField('legacyField'); // Deletes key + clears bound DOM inputs

// 3. Lists (db.lists — O(1) read-only live view on Naizo.getList(), synchronized across all [naizo-list="name"] containers)
const items = Naizo.getList('tasks'); // Uncloned/unfrozen O(1) view (< 0.5 ms); never mutate items[i] or items.push() directly
Naizo.setList('tasks', [{ id: 't-1', done: false, task: 'Synced from API', priority: 'High' }]); // Single-pass replace or clear ([])
Naizo.addItem('tasks', { id: 't-2', done: false, task: 'New task', priority: 'Med' });
Naizo.updateItem('tasks', 0, { done: true }); // Shallow-merges into item 0, preserving pass-through keys
Naizo.moveItem('tasks', 2, 0); // Emits naizo:change with { scope: 'lists', action: 'move', list, fromIndex, toIndex, source: 'api', db }
Naizo.removeItem('tasks', 1);

// 4. Synchronous Batching (nestable persistence & naizo:change coalescing)
Naizo.batch(() => {
  Naizo.set('activeNoteId', 'note-102');
  Naizo.updateItem('tasks', 0, { done: true });
  Naizo.setField('status', 'In Review');
}); // Options: { silent?: boolean, deferPersist?: boolean }; emits 1 { scope: 'batch', action: 'batch', source: 'api', db } unless silent

// 5. Parser-Safe Boot Readiness & Non-Reentrant FIFO Events
window.addEventListener('naizo:hydrate', (e) => {
  // Fired on boot, external disk merge, cross-tab storage sync, full-DB fetch, Restore Backup, and Reset
  console.log('Hydrated store:', e.detail);
});
window.addEventListener('naizo:change', (e) => {
  // e.detail: {
  //   scope: 'fields' | 'lists' | 'custom' | 'db' | 'batch' | 'reset' | 'restore',
  //   action?: 'add' | 'update' | 'remove' | 'move' | 'set' | 'delete' | 'batch',
  //   source?: 'dom' | 'api',
  //   list?, key?, index?, fromIndex?, toIndex?, value?, db
  // }
  // User edits inside [naizo-item] emit { scope: 'lists', action: 'update', list, index, key, value, source: 'dom', db }.
  // Re-entrant Naizo.* mutations inside a listener queue FIFO (non-reentrant, capped at 10 passes with console.warn — avoid bare if (syncing) return; guards that drop queued renders).
  console.log('Changed:', e.detail);
});
window.addEventListener('naizo:item', (e) => {
  // e.detail: { list, item, data, index }
  console.log('New list row:', e.detail);
});
window.addEventListener('naizo:fetch', (e) => {
  // e.detail: { url, method, ok, status, target, data, error }
  console.log('API result:', e.detail);
});
window.Naizo?.ready((db) => {
  console.log('Ready:', db);
});

// 6. Mini-API Client, Dynamic Subtrees, Persistence, Reset, & Export
const apiRes = await Naizo.fetch('https://api.example.com/tasks', {
  method: 'GET', // 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: 'data.items',
  into: 'list:tasks', // 'field:<key>' | 'list:<name>' | 'custom:<key>' | 'db' | '#selector' (omit to return data without mutating store)
}); // Resolves { url, method, ok, status, target, data, error } without throwing
Naizo.bind(containerEl); // Hydrate dynamically inserted DOM from store (skips persistence if seeding mutates zero keys)
const ok = await Naizo.save(); // Flush cache + await single-flight disk write (preserves mtime when on-disk #naizodb already matches)
Naizo.reset(); // Back up dirty state to naizodb_backup_<key> (Restore Backup) and reset to initial boot baseline
const linked = await Naizo.link(); // Prompt/resume FileSystemFileHandle (decoded suggestedName + wrong-file guard + stale pre-link backup cleanup) & write #naizodb to disk
await Naizo.unlink(); // Forget linked FileSystemFileHandle
const json = await Naizo.copyJSON(); // Copy 2-space #naizodb JSON to clipboard
const html = Naizo.exportHTML(); // Clean HTML snapshot with baked attributes & stripped [naizo-strip] / runtime UI
const dlHtml = Naizo.downloadHTML('app.html'); // Download portable HTML rewritten to dist/naizo.min.js CDN URL
```

### Headless / Custom Persistence Bar (`naizo-no-pill` + `await Naizo.link()`)

Only add `naizo-no-pill` (or `data-naizo-no-pill`) when the user asks to hide the Status Pill (kiosk views, printable reports, embedded previews, or custom persistence chrome). When doing so in Local Mode, always expose `⌘S` / `Ctrl+S` or an explicit `<button type="button" onclick="Naizo.link()">Link Disk</button>` (`await Naizo.link()`) button so users can still grant disk write access.

---

## 4. Declarative Mini-API Client, `#net` Indicator, & CORS Rules

```html
<!-- Seed a list once on first boot only when empty (preserves user edits across reloads) -->
<div
  naizo-get="https://api.github.com/repos/nickosh/naizo/issues"
  naizo-into="list:issues"
  naizo-trigger="init"
></div>

<!-- Pull a nested JSON scalar into db.fields on click -->
<button
  type="button"
  naizo-get="https://api.example.com/status.json"
  naizo-path="release.latestTag"
  naizo-into="field:release_tag"
>
  Sync Tag
</button>

<!-- Push db.fields to a webhook via CORS-safelisted text/plain;charset=UTF-8 POST -->
<button type="button" naizo-post="https://hooks.example.com/notify" naizo-body="fields">
  Send Update
</button>
```

- **Store-first vs. DOM-only vs. non-mutating fetch:**
  - `naizo-into="field:<key>"`, `list:<name>`, `custom:<key>`, or `db` (default on `naizo-get`, saving any non-empty `store` to `naizodb_backup_<key>` before overwriting) persists into `#naizodb`.
  - `naizo-into="#selector"` writes strictly via `textContent` as a transient DOM preview without mutating `#naizodb`. Because `#selector` lookup skips `[naizo-ignore]` / `[naizo-strip]` subtrees, **never** put `naizo-ignore` on a `#selector` target—unbound elements without `naizo="key"` already stay out of `#naizodb`.
  - Omitting `naizo-into` on `naizo-post` or omitting `options.into` on `await Naizo.fetch(url)` returns `{ ok, status, data }` without mutating `store`, ideal for transforming third-party JSON before calling `Naizo.setList()` / `Naizo.setField()` (see `examples/weather.html`).
- **Rightmost `#net` wired-globe indicator:** Appears automatically on the right edge of the Status Pill (`#__naizodb_host__`) once a page declares `[naizo-get]` / `[naizo-post]` or calls `Naizo.fetch()`. Shows `API idle`, `API active` (`L→R` wave held `>= 600 ms`), or `API request failed` (sticky red pulse cleared on click or reload). Inspect failed requests in the browser's `DevTools` `Network` tab.
- **Local Mode (`file://`) vs. Online Mode (`https://`) CORS:**
  - Opening from `file://` sends `Origin: null`, which requires `Access-Control-Allow-Origin: *` on remote APIs to read responses (or `naizo-cors="no-cors"` without `naizo-into` for fire-and-forget webhooks) and blocks relative `fetch('./data.json')` unless served over a plain local HTTP server (`python3 -m http.server`).
  - Hosted `https://` pages resolve relative `./preset.json` URLs directly, bake fetched data into `⬇ Save to PC` downloads, block mixed-content `http://` endpoints, and require `Access-Control-Allow-Private-Network: true` for `localhost` loopback calls.

---

## 5. Custom JS State Architectures & Why `naizo.js` Omits Widget Directives

`naizo.js` keeps its runtime compact and predictable by pairing its synchronous store with native HTML5 + CSS rather than inventing a custom template/widget DSL. Never invent non-existent directives (`naizo-tab`, `naizo-panel`, nested `naizo-list`, `naizo-text`, `naizo-href`, `naizo-index`, `naizo-options`, `naizo-autocreate-option`, `naizo-lazy`, `naizo-cloak`)—use these idiomatic patterns instead:

### (a) Persisted View Tabs (`naizo-tab` / `naizo-panel` omitted — Zero JS)

Use `<label>` + `.sr-only` `<input type="radio" name="view_tab" value="..." naizo="active_tab">` + pure CSS `.tabs-root:has(input[name="view_tab"][value="..."]:checked)` as shown in [`../SKILL.md`](../SKILL.md) (`0` `<script>` tags).

### (b) Sub-Arrays Inside `[naizo-item]` (Nested `[naizo-list]` omitted)

Store sub-arrays directly on each item (`item.slots` passes through untouched), render into a `[naizo-ignore]` mount memoized via `dataset.slotSignature` so unrelated edits preserve focus, and commit changes with `Naizo.updateItem()` / `Naizo.batch()`:

```html
<div id="projects-list" naizo-list="projects" naizo-no-controls>
  <template naizo-template>
    <article class="project-card" naizo-item>
      <label><input type="text" naizo="name" placeholder="Project name..." /></label>
      <div class="slots-mount" naizo-ignore></div>
    </article>
  </template>
</div>

<script>
  function syncProjectSlots() {
    if (!window.Naizo) return;
    const projects = Naizo.getList('projects');
    document.querySelectorAll('#projects-list > [naizo-item]').forEach((card, cardIdx) => {
      const mount = card.querySelector('.slots-mount');
      const slots = Array.isArray(projects[cardIdx]?.slots) ? projects[cardIdx].slots : [];
      const sig = JSON.stringify(slots);
      if (!mount || mount.dataset.slotSignature === sig) return;
      mount.dataset.slotSignature = sig;
      mount.replaceChildren(
        ...slots.map((slot, slotIdx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = `${slot.quarter}: ${slot.hours}h ×`;
          btn.addEventListener('click', () => {
            const latest = Array.isArray(Naizo.getList('projects')[cardIdx]?.slots)
              ? Naizo.getList('projects')[cardIdx].slots
              : [];
            Naizo.batch(() => {
              Naizo.updateItem('projects', cardIdx, {
                slots: latest.filter((_, i) => i !== slotIdx),
              });
            });
          });
          return btn;
        }),
      );
    });
  }
  window.addEventListener('naizo:hydrate', syncProjectSlots);
  window.addEventListener('naizo:change', syncProjectSlots);
  window.Naizo?.ready(syncProjectSlots);
</script>
```

### (c) 60fps Coupled `<input type="range">` `100%`-Ceiling Sliders (`{ deferPersist: true }`)

Use `Naizo.batch(fn, { deferPersist: true })` during high-frequency scrub gestures to update `store` and bound DOM synchronously in `< 0.5 ms` while deferring `JSON.stringify` / `localStorage` writes to the 150 ms debounce:

```html
<style>
  input.alloc-range {
    appearance: none;
    width: 100%;
    height: 8px;
    border-radius: 999px;
    background:
      linear-gradient(
        to right,
        #10b981 0% var(--val, 0%),
        #e5e0d8 var(--val, 0%) var(--cap, 100%),
        transparent var(--cap, 100%) 100%
      ),
      repeating-linear-gradient(-45deg, #f5f2eb 0 4px, #ded8cc 4px 8px);
  }
</style>

<div id="alloc-group">
  <label>
    Build (<span naizo="alloc_build">40</span>%)
    <input type="range" class="alloc-range" min="0" max="100" naizo="alloc_build" value="40" />
  </label>
  <label>
    Polish (<span naizo="alloc_polish">30</span>%)
    <input type="range" class="alloc-range" min="0" max="100" naizo="alloc_polish" value="30" />
  </label>
  <p>Unallocated headroom: <strong naizo="alloc_free">30</strong>%</p>
</div>

<script>
  const KEYS = ['alloc_build', 'alloc_polish'];
  function paintSliderTracks() {
    if (!window.Naizo) return;
    const vals = KEYS.map((k) => Number(Naizo.getField(k) ?? 0));
    const total = vals.reduce((a, b) => a + b, 0);
    KEYS.forEach((key, idx) => {
      const el = document.querySelector(`input.alloc-range[naizo="${key}"]`);
      if (!el) return;
      const cap = Math.max(0, 100 - (total - vals[idx]));
      el.style.setProperty('--val', `${vals[idx]}%`);
      el.style.setProperty('--cap', `${cap}%`);
    });
  }
  document.getElementById('alloc-group').addEventListener(
    'input',
    (e) => {
      const key = e.target.getAttribute?.('naizo');
      if (!KEYS.includes(key)) return;
      const otherSum = KEYS.filter((k) => k !== key).reduce(
        (sum, k) => sum + Number(Naizo.getField(k) ?? 0),
        0,
      );
      const clamped = Math.min(Number(e.target.value), Math.max(0, 100 - otherSum));
      if (clamped !== Number(e.target.value)) e.target.value = String(clamped);
      Naizo.batch(
        () => {
          Naizo.setField(key, clamped);
          Naizo.setField('alloc_free', Math.max(0, 100 - otherSum - clamped));
        },
        { deferPersist: true },
      );
    },
    true,
  );
  window.addEventListener('naizo:hydrate', paintSliderTracks);
  window.addEventListener('naizo:change', paintSliderTracks);
  window.Naizo?.ready(paintSliderTracks);
</script>
```

### (d) Plain-Text Mirroring + Shared `<datalist>` + `[naizo-ignore]` Safe Links/Badges (`naizo-text`, `naizo-href`, `naizo-index` omitted)

Passive leaves (`<h3 naizo="name">`) already mirror sibling inputs via `textContent` regardless of DOM order. Pair a shared `<datalist id="...">` outside `[naizo-list]` with a `[naizo-ignore]` link/badge decorator that checks `/^https?:\/\//i`:

```html
<datalist id="owner-directory">
  <option value="Alex"></option>
  <option value="Jordan"></option>
</datalist>

<div id="cards-list" naizo-list="cards">
  <template naizo-template>
    <article class="card" naizo-item>
      <header>
        <span class="card-index" naizo-ignore></span>
        <h3 naizo="name"></h3>
        <a class="card-link" naizo-ignore target="_blank" rel="noopener noreferrer" hidden
          >Open ↗</a
        >
      </header>
      <label>Title <input type="text" naizo="name" value="Untitled" /></label>
      <label>Owner <input type="text" naizo="owner" list="owner-directory" /></label>
      <label>Spec URL <input type="url" naizo="spec_url" placeholder="https://..." /></label>
    </article>
  </template>
</div>

<script>
  function syncCardMeta() {
    if (!window.Naizo) return;
    const cards = Naizo.getList('cards');
    document.querySelectorAll('#cards-list > [naizo-item]').forEach((row, i) => {
      const badge = row.querySelector('.card-index');
      if (badge) badge.textContent = `CARD-${String(i + 1).padStart(2, '0')}`;
      const link = row.querySelector('.card-link');
      const rawUrl = String(cards[i]?.spec_url ?? '').trim();
      const safeHref = /^https?:\/\//i.test(rawUrl) ? rawUrl : '';
      if (link) {
        link.hidden = !safeHref;
        if (safeHref) link.href = safeHref;
      }
    });
  }
  window.addEventListener('naizo:hydrate', syncCardMeta);
  window.addEventListener('naizo:change', syncCardMeta);
  window.Naizo?.ready(syncCardMeta);
</script>
```

### (e) Syncing Dynamic `<option>` Lists into `template[naizo-template]` `.content` (`naizo-options` / `naizo-autocreate-option` omitted)

Sync dynamic `<option>` elements into both `template[naizo-template]` `.content` (for future clones) and rendered `[naizo-item]` `<select>` elements:

```javascript
function syncTeamSelectOptions() {
  if (!window.Naizo) return;
  const teams = Naizo.getList('teams')
    .map((t) => String(t.name ?? '').trim())
    .filter(Boolean);
  const buildOptions = (selectEl, currentVal) => {
    selectEl.replaceChildren(
      new Option('— Unassigned —', ''),
      ...teams.map((name) => new Option(name, name)),
    );
    selectEl.value = teams.includes(currentVal) ? currentVal : '';
    if (!currentVal && selectEl.value !== '') selectEl.selectedIndex = -1;
  };

  const tpl = document.querySelector('[naizo-list="tasks"] > template[naizo-template]');
  const tplSelect = tpl?.content.querySelector('select[naizo="team"]');
  if (tplSelect) buildOptions(tplSelect, '');

  const tasks = Naizo.getList('tasks');
  document.querySelectorAll('[naizo-list="tasks"] > [naizo-item]').forEach((row, i) => {
    const sel = row.querySelector('select[naizo="team"]');
    if (sel) buildOptions(sel, String(tasks[i]?.team ?? ''));
  });
}
window.addEventListener('naizo:hydrate', syncTeamSelectOptions);
window.addEventListener('naizo:change', (e) => {
  if (e.detail?.list === 'teams' || e.detail?.scope === 'batch') syncTeamSelectOptions();
});
window.Naizo?.ready(syncTeamSelectOptions);
```

### (f) Commit-Time Cross-Field Derivation via Delegated Native `'change'` (`naizo-lazy` omitted)

Because `naizo.js` updates `store` on every `input` keystroke, `naizo:change` fires live during typing rather than on `blur`. Attach a delegated native DOM `'change'` listener when deriving `name → slug` or `title → sku` on commit:

```javascript
document.querySelector('[naizo-list="cards"]').addEventListener('change', (e) => {
  if (!(e.target instanceof HTMLInputElement) || e.target.getAttribute('naizo') !== 'name') return;
  const itemEl = e.target.closest('[naizo-item]');
  const rows = Array.from(document.querySelectorAll('[naizo-list="cards"] > [naizo-item]'));
  const index = itemEl ? rows.indexOf(itemEl) : -1;
  if (index < 0) return;
  const item = Naizo.getList('cards')[index];
  if (item && !String(item.slug ?? '').trim()) {
    const slug = e.target.value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (slug) Naizo.updateItem('cards', index, { slug });
  }
});
```

### (g) Immutable Raw-Record Triage Pools (`Naizo.clearList`, `Naizo.updateWhere`, `naizo-cloak` omitted)

Use `Naizo.setList(name, [])` to clear lists, `<template naizo-template>` with `0` static `[naizo-item]` shells to prevent pre-hydration flash without `[naizo-cloak]`, and keep imported source rows untouched in `db.lists.raw_records` while recording human merges/clarifications in `db.lists.merged_items` via `Naizo.batch()`:

```javascript
function mergeSelectedRecords(sourceIds, canonicalTitle) {
  const groupId = 'grp-' + Date.now();
  Naizo.batch(() => {
    Naizo.addItem('merged_items', {
      id: groupId,
      title: canonicalTitle,
      sourceIds,
      status: 'Needs Clarification',
    });
    Naizo.set('selectedRawIds', []);
  });
}
```
