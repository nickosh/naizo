# Starter HTML Application Blueprints (`naizo.js`)

Copy-ready starter HTML blueprints covering both **Tier-1 Zero-JS** documents (`starter`, `checklist`) and **Tier-2 Custom Interactive** applications (`notes`, `inventory`, `weather`, `option-lab`). Full interactive versions also live in the repository's `examples/` directory (`examples/starter.html`, `examples/checklist.html`, `examples/notes.html`, `examples/inventory.html`, `examples/weather.html`).

---

## 1. `starter` — Project Spec & Implementation Plan (Tier 1, Zero JS)

Use for living specs, ADRs, RFCs, and milestone plans with editable metadata, pure-CSS `:has()` tabs, `<details>` sections, and a `[naizo-list]` task table—**`0` `<script>` tags in `<body>`**:

```html
<!doctype html>
<html lang="en" naizo-id="project-spec">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Feature Spec</title>
    <script id="naizodb" type="application/json">
      {
        "_meta": { "id": "project-spec" },
        "fields": {
          "spec_title": "Checkout Latency Reduction Plan",
          "owner": "Alex",
          "status": "In Review",
          "active_tab": "plan",
          "risks_open": true,
          "risk_notes": "Verify fallback behavior when Redis cache is cold."
        },
        "lists": {
          "milestones": [
            { "id": "m-1", "done": true, "task": "Baseline p95 checkout trace", "owner": "Alex" },
            {
              "id": "m-2",
              "done": false,
              "task": "Parallelize tax + shipping quote",
              "owner": "Sam"
            }
          ]
        },
        "custom": {}
      }
    </script>
    <script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.min.js" defer></script>
    <style>
      body {
        margin: 0;
        padding: 2.5rem 1.25rem 5rem;
        background: #faf8f5;
        color: #1c1b18;
        font:
          16px/1.7 system-ui,
          sans-serif;
      }
      main {
        max-width: 820px;
        margin: 0 auto;
      }
      .meta-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
        gap: 0.75rem;
        padding: 1rem 0;
        border-block: 1px solid #e5e0d8;
      }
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
        margin-top: 1.5rem;
        border-bottom: 1px solid #e5e0d8;
      }
      .tab-btn {
        padding: 0.45rem 0.85rem;
        cursor: pointer;
        border-bottom: 2px solid transparent;
      }
      .tab-btn:has(input:checked) {
        border-bottom-color: #a8432b;
        font-weight: 600;
      }
      .tabs-root [data-tab-panel] {
        display: none;
        padding-top: 1rem;
      }
      .tabs-root:has(input[name='spec_tab'][value='plan']:checked) [data-tab-panel='plan'],
      .tabs-root:has(input[name='spec_tab'][value='risks']:checked) [data-tab-panel='risks'] {
        display: block;
      }
      .row {
        display: grid;
        grid-template-columns: auto 1fr 140px;
        gap: 0.5rem;
        align-items: center;
        padding: 0.4rem 0;
      }
      .row > * {
        min-width: 0;
      }
    </style>
  </head>
  <body>
    <main>
      <h1 contenteditable="true" naizo="spec_title">Checkout Latency Reduction Plan</h1>
      <div class="meta-grid">
        <label>Owner <input type="text" naizo="owner" /></label>
        <label>
          Status
          <select naizo="status">
            <option value="Draft">Draft</option>
            <option value="In Review">In Review</option>
            <option value="Approved">Approved</option>
          </select>
        </label>
      </div>

      <div class="tabs-root">
        <nav class="tab-bar" role="tablist">
          <label class="tab-btn">
            <input
              type="radio"
              class="sr-only"
              name="spec_tab"
              value="plan"
              naizo="active_tab"
              checked
            />
            Milestones
          </label>
          <label class="tab-btn">
            <input type="radio" class="sr-only" name="spec_tab" value="risks" naizo="active_tab" />
            Risks &amp; Notes
          </label>
        </nav>

        <section data-tab-panel="plan">
          <div naizo-list="milestones">
            <template naizo-template>
              <div class="row" naizo-item>
                <label
                  ><input type="checkbox" naizo="done" /><span class="sr-only">Done</span></label
                >
                <label><input type="text" naizo="task" placeholder="Milestone..." /></label>
                <label><input type="text" naizo="owner" placeholder="Owner" /></label>
              </div>
            </template>
          </div>
        </section>

        <section data-tab-panel="risks">
          <details naizo="risks_open" open>
            <summary>Operational Rollout Notes</summary>
            <label><textarea naizo="risk_notes" rows="4" style="width: 100%"></textarea></label>
          </details>
        </section>
      </div>
    </main>
  </body>
</html>
```

---

## 2. `checklist` — Release Sign-Off & QA Triage Sheet (Tier 1, Zero JS)

Use for PR reviews, QA sign-off sheets, and operational runbooks with nullable `<select>` priorities and zero custom JavaScript:

```html
<!doctype html>
<html lang="en" naizo-id="release-checklist">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Release Checklist</title>
    <script id="naizodb" type="application/json">
      {
        "_meta": { "id": "release-checklist" },
        "fields": {
          "checklist_title": "Pre-Release Verification Checklist",
          "reviewer": "Jordan",
          "environment": "Staging",
          "ready_for_release": false
        },
        "lists": {
          "checks": [
            {
              "id": "chk-1",
              "done": true,
              "task": "Run full unit & bundle check suite",
              "priority": "High"
            },
            {
              "id": "chk-2",
              "done": false,
              "task": "Verify offline HTML snapshot export",
              "priority": "Med"
            }
          ]
        },
        "custom": {}
      }
    </script>
    <script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.min.js" defer></script>
  </head>
  <body>
    <h1 contenteditable="true" naizo="checklist_title">Pre-Release Verification Checklist</h1>
    <section>
      <label>Reviewer <input type="text" naizo="reviewer" /></label>
      <label>
        Environment
        <select naizo="environment">
          <option value="Local">Local</option>
          <option value="Staging">Staging</option>
          <option value="Production">Production</option>
        </select>
      </label>
      <label><input type="checkbox" naizo="ready_for_release" /> Ready for Release</label>
    </section>

    <section>
      <h2>Verification Items</h2>
      <div naizo-list="checks">
        <template naizo-template>
          <div class="check-row" naizo-item>
            <label><input type="checkbox" naizo="done" /><span>Done</span></label>
            <label><input type="text" naizo="task" placeholder="Add verification step..." /></label>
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
    </section>
  </body>
</html>
```

---

## 3. `notes` — Zero-DOM-Wipe Master–Detail Workspace (Tier 2)

Render every note as a live `[naizo-item]` inside `<main naizo-list="notes" naizo-no-controls>` (never copy text into a single shared `<textarea>`), store `activeNoteId` in `db.custom`, mark runtime-rendered sidebar buttons with `data-naizo-strip` so exported HTML stays clean, and attach `'naizo:hydrate'` / `'naizo:change'` before `window.Naizo?.ready()`:

```html
<!doctype html>
<html lang="en" naizo-id="engineering-notes">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Engineering Notebook</title>
    <script id="naizodb" type="application/json">
      {
        "_meta": { "id": "engineering-notes" },
        "fields": {
          "notebook_title": "Engineering Notebook",
          "category_filter": "all",
          "theme": "system"
        },
        "lists": {
          "notes": [
            {
              "id": "note-1",
              "title": "Sync Architecture",
              "category": "Architecture",
              "pinned": true,
              "body": "Keep \u003cscript id=\"naizodb\"\u003e as canonical data."
            }
          ]
        },
        "custom": { "activeNoteId": "note-1" }
      }
    </script>
    <script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.min.js" defer></script>
    <style>
      [naizo-list='notes'] > .note-pane {
        display: none;
      }
      [naizo-list='notes'] > .note-pane.is-active {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }
    </style>
  </head>
  <body>
    <h1 contenteditable="true" naizo="notebook_title">Engineering Notebook</h1>
    <aside>
      <input id="note-search" type="search" naizo-ignore placeholder="Search notes..." />
      <select id="category-filter" naizo="category_filter">
        <option value="all">All Categories</option>
        <option value="Architecture">Architecture</option>
        <option value="Runbook">Runbook</option>
      </select>
      <button id="new-note-btn" type="button" naizo-ignore>+ New Note</button>
      <div id="note-sidebar-list" naizo-ignore></div>
    </aside>

    <main naizo-list="notes" naizo-no-controls>
      <template naizo-template>
        <article class="note-pane" naizo-item>
          <label><input type="text" naizo="title" placeholder="Note title..." /></label>
          <label>
            <select naizo="category">
              <option value="Architecture">Architecture</option>
              <option value="Runbook">Runbook</option>
            </select>
          </label>
          <label><input type="checkbox" naizo="pinned" /> Pinned</label>
          <label><textarea naizo="body" rows="12"></textarea></label>
        </article>
      </template>
    </main>

    <script>
      function syncNotebookUi() {
        if (!window.Naizo) return;
        const notes = Naizo.getList('notes');
        const query = (document.getElementById('note-search')?.value || '').trim().toLowerCase();
        const cat = Naizo.getField('category_filter') || 'all';
        const activeId = Naizo.get('activeNoteId') || notes[0]?.id;

        document.querySelectorAll('[naizo-list="notes"] > [naizo-item]').forEach((pane, idx) => {
          pane.classList.toggle('is-active', notes[idx]?.id === activeId);
        });

        const sidebar = document.getElementById('note-sidebar-list');
        if (!sidebar) return;
        sidebar.replaceChildren(
          ...notes
            .filter(
              (n) =>
                (cat === 'all' || n.category === cat) &&
                (!query || `${n.title} ${n.body}`.toLowerCase().includes(query)),
            )
            .map((note) => {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.setAttribute('data-naizo-strip', '');
              btn.textContent = note.title || 'Untitled';
              btn.addEventListener('click', () => Naizo.set('activeNoteId', note.id));
              return btn;
            }),
        );
      }

      document.getElementById('note-search').addEventListener('input', syncNotebookUi);
      document.getElementById('new-note-btn').addEventListener('click', () => {
        const id = 'note-' + Date.now();
        Naizo.batch(() => {
          Naizo.addItem('notes', {
            id,
            title: 'Untitled',
            category: 'Architecture',
            pinned: false,
            body: '',
          });
          Naizo.set('activeNoteId', id);
        });
      });

      window.addEventListener('naizo:hydrate', syncNotebookUi);
      window.addEventListener('naizo:change', syncNotebookUi);
      window.Naizo?.ready(syncNotebookUi);
    </script>
  </body>
</html>
```

---

## 4. `inventory` — Filterable Card Grid with Pass-Through Custom Keys (Tier 2)

Filter cards non-destructively via `row.hidden = !matches` (never remove `[naizo-item]` nodes from the DOM to filter), sort via `row.style.order`, and render arbitrary extra item properties into `[naizo-ignore]` badges from `Naizo.getList()`:

```html
<!doctype html>
<html lang="en" naizo-id="hardware-inventory">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Hardware Inventory</title>
    <script id="naizodb" type="application/json">
      {
        "_meta": { "id": "hardware-inventory" },
        "fields": { "status_filter": "all" },
        "lists": {
          "inventory": [
            {
              "id": "inv-1",
              "sku": "DEV-01",
              "name": "Mac mini Lab Host",
              "status": "Active",
              "qty": 2,
              "rack": "A3"
            }
          ]
        },
        "custom": {}
      }
    </script>
    <script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.min.js" defer></script>
  </head>
  <body>
    <header>
      <input id="inv-search" type="search" naizo-ignore placeholder="Filter SKU or name..." />
      <select naizo="status_filter">
        <option value="all">All Statuses</option>
        <option value="Active">Active</option>
        <option value="Spare">Spare</option>
      </select>
    </header>

    <div id="inv-grid" naizo-list="inventory">
      <template naizo-template>
        <article class="inv-card" naizo-item>
          <label>SKU <input type="text" naizo="sku" /></label>
          <label>Name <input type="text" naizo="name" /></label>
          <label>
            Status
            <select naizo="status">
              <option value="Active">Active</option>
              <option value="Spare">Spare</option>
            </select>
          </label>
          <label>Qty <input type="number" naizo="qty" min="0" /></label>
          <div class="extra-badges" naizo-ignore></div>
        </article>
      </template>
    </div>

    <script>
      const STANDARD_KEYS = new Set(['id', 'sku', 'name', 'status', 'qty']);
      function syncInventoryView() {
        if (!window.Naizo) return;
        const items = Naizo.getList('inventory');
        const q = (document.getElementById('inv-search')?.value || '').trim().toLowerCase();
        const statusFilter = Naizo.getField('status_filter') || 'all';

        document.querySelectorAll('#inv-grid > [naizo-item]').forEach((card, idx) => {
          const item = items[idx] || {};
          const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
          const matchesQuery =
            !q || `${item.sku || ''} ${item.name || ''}`.toLowerCase().includes(q);
          card.hidden = !(matchesStatus && matchesQuery);

          const badges = card.querySelector('.extra-badges');
          if (badges) {
            const extras = Object.entries(item).filter(([k]) => !STANDARD_KEYS.has(k));
            badges.textContent = extras.map(([k, v]) => `${k}: ${v}`).join(' · ');
          }
        });
      }

      document.getElementById('inv-search').addEventListener('input', syncInventoryView);
      window.addEventListener('naizo:hydrate', syncInventoryView);
      window.addEventListener('naizo:change', syncInventoryView);
      window.Naizo?.ready(syncInventoryView);
    </script>
  </body>
</html>
```

---

## 5. `weather` — Live HTTP API Studio & Webhook Sync (Tier 2)

Pair non-mutating `await Naizo.fetch(url)` (transforming public CORS JSON before writing via `Naizo.setList()`) with declarative `naizo-post` → `naizo-into="#api-receipt"` (omitting `naizo-ignore` on `#api-receipt` so `#selector` routing matches):

```html
<!doctype html>
<html lang="en" naizo-id="weather-studio">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Field Weather Studio</title>
    <script id="naizodb" type="application/json">
      {
        "_meta": { "id": "weather-studio" },
        "fields": { "location_name": "Tokyo", "lat": 35.6762, "lon": 139.6503 },
        "lists": { "stops": [] },
        "custom": { "hourly": [] }
      }
    </script>
    <script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.min.js" defer></script>
  </head>
  <body>
    <h1 naizo="location_name">Tokyo</h1>
    <button id="refresh-wx-btn" type="button" naizo-ignore>Refresh Forecast</button>
    <button
      type="button"
      naizo-post="https://httpbin.org/post"
      naizo-body="db"
      naizo-path="url"
      naizo-into="#api-receipt"
    >
      Sync Snapshot
    </button>
    <p id="api-receipt">Ready to sync.</p>
    <div id="forecast-summary" naizo-ignore></div>

    <script>
      function renderWeatherUi() {
        if (!window.Naizo) return;
        const hourly = Naizo.get('hourly') || [];
        const summary = document.getElementById('forecast-summary');
        if (summary) {
          summary.textContent = hourly.length
            ? `Loaded ${hourly.length} forecast hours.`
            : 'Click Refresh Forecast to load live data.';
        }
      }

      document.getElementById('refresh-wx-btn').addEventListener('click', async () => {
        const lat = Naizo.getField('lat') ?? 35.6762;
        const lon = Naizo.getField('lon') ?? 139.6503;
        const res = await Naizo.fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=temperature_2m&forecast_days=1`,
        );
        if (res.ok && res.data?.hourly?.temperature_2m) {
          Naizo.set('hourly', res.data.hourly.temperature_2m.slice(0, 12));
        }
      });

      window.addEventListener('naizo:hydrate', renderWeatherUi);
      window.addEventListener('naizo:change', renderWeatherUi);
      window.Naizo?.ready(renderWeatherUi);
    </script>
  </body>
</html>
```

---

## 6. `option-lab` — Interactive Design & Architecture Option Lab (Tier 2)

Generate a self-persisting comparison page when helping a human review visual directions, layout density, or architecture trade-offs—letting them toggle live options, write feedback in `<textarea naizo="design_notes">`, and press **`⌘S` / `Ctrl+S`** so you can read `<script id="naizodb">` on the next turn:

```html
<!doctype html>
<html lang="en" naizo-id="design-option-lab" data-direction="editorial" data-density="comfortable">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Design Option Lab</title>
    <script id="naizodb" type="application/json">
      {
        "_meta": { "id": "design-option-lab" },
        "fields": {
          "direction": "editorial",
          "density": "comfortable",
          "approved_variant": "",
          "design_notes": ""
        },
        "lists": {},
        "custom": {}
      }
    </script>
    <script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.min.js" defer></script>
    <style>
      html[data-direction='editorial'] {
        background: #faf8f5;
        color: #1c1b18;
      }
      html[data-direction='contrast'] {
        background: #141311;
        color: #ece8e1;
      }
      html[data-density='compact'] main {
        max-width: 680px;
        line-height: 1.5;
      }
      html[data-density='comfortable'] main {
        max-width: 860px;
        line-height: 1.75;
      }
    </style>
  </head>
  <body>
    <main>
      <h1>Design Direction Review</h1>
      <fieldset>
        <legend>Direction</legend>
        <label
          ><input type="radio" name="dir" value="editorial" naizo="direction" checked />
          Editorial</label
        >
        <label
          ><input type="radio" name="dir" value="contrast" naizo="direction" /> High Contrast</label
        >
      </fieldset>
      <label>
        Density
        <select naizo="density">
          <option value="comfortable">Comfortable</option>
          <option value="compact">Compact</option>
        </select>
      </label>
      <label>
        Preferred Option
        <select naizo="approved_variant">
          <option value="">— Select… —</option>
          <option value="Option A">Option A</option>
          <option value="Option B">Option B</option>
        </select>
      </label>
      <label>
        Review Notes (press ⌘S / Ctrl+S when done)
        <textarea
          naizo="design_notes"
          rows="4"
          placeholder="Share what to keep or adjust..."
        ></textarea>
      </label>
    </main>

    <script>
      function syncPreview() {
        if (!window.Naizo) return;
        document.documentElement.dataset.direction = String(
          Naizo.getField('direction') || 'editorial',
        );
        document.documentElement.dataset.density = String(
          Naizo.getField('density') || 'comfortable',
        );
      }
      window.addEventListener('naizo:hydrate', syncPreview);
      window.addEventListener('naizo:change', syncPreview);
      window.Naizo?.ready(syncPreview);
    </script>
  </body>
</html>
```
