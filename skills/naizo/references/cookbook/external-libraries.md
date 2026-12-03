# External Libraries & Clean HTML Export (`naizo-ignore` vs. `data-naizo-strip`)

Use this guide when combining **`naizo.js`** with client-side CSS or JavaScript libraries that inject `<style>` blocks, replace DOM elements, or mount runtime `<svg>`, `<canvas>`, or map viewports – including **Tailwind Play CDN**, **Basecoat UI**, **Lucide** (or Feather/Heroicons), **Mermaid**, **Prism / Highlight.js**, **Chart.js**, **OpenLayers**, **PapaParse**, and **`canvas-confetti`**.

---

## 1. Universal Persistence & Clean Export Contract (`naizo-ignore` vs. `data-naizo-strip`)

`naizo.js` writes HTML in two distinct ways depending on mode:

1. **Local Mode Surgical Disk Sync (`⌘S` / `Link Disk`):** Reads the linked `.html` file on disk and replaces **only** the `<script id="naizodb">...</script>` JSON block in place. Runtime `<style>` tags, `<svg>` icons, or `<canvas>` nodes injected into the live browser DOM never touch your `.html` file on disk.
2. **Full-HTML Snapshot Export (`Naizo.exportHTML()` & Online Mode `⬇ Save to PC` / `Naizo.downloadHTML()`):** Clones `document.documentElement`, bakes current form states (`value`, `checked`, `selected`, `open`) onto bound controls, and removes every element matching **`[naizo-strip], [data-naizo-strip]`** while keeping **`[naizo-ignore], [data-naizo-ignore]`** intact.

| Attribute                       | Bound to `#naizodb`? | Preserved on `⬇ Save to PC` / `exportHTML()`? | Use For                                                                                                                    |
| ------------------------------- | -------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `naizo-ignore` (`data-naizo-*`) | No                   | **Yes (kept)**                                | Permanent mount frames, search inputs, `<dialog naizo-ignore>` modals, and lightweight source wrappers for icons/diagrams. |
| `naizo-strip` (`data-naizo-*`)  | No                   | **No (removed)**                              | Runtime-generated `<style>` tags, rendered `<svg>` diagrams/icons, map viewports, particle canvases, and hosted analytics. |

---

## 2. Tailwind Play CDN (`@tailwindcss/browser` / `cdn.tailwindcss.com`)

Tailwind's browser Play CDN scans the live DOM and appends a generated `<style>` tag into `<head>`. Without `data-naizo-strip`, clicking **`⬇ Save to PC`** bakes ~30–50 KB of generated utility CSS into `<head>` _alongside_ the Tailwind CDN `<script>`, bloating the saved `.html` file and risking stale specificity on reopen.

Mark your authored `<style id="app-styles">` explicitly and tag dynamically injected `<style>` elements in `<head>` with `data-naizo-strip="true"`:

```html
<head>
  <script id="naizodb" type="application/json">
    { "_meta": {}, "fields": { "title": "Tailwind Studio" }, "lists": {}, "custom": {} }
  </script>

  <!-- Author styles stay untagged so they survive exportHTML() / Save to PC -->
  <style id="app-styles">
    body {
      padding-bottom: 5.5rem;
    }
  </style>

  <!-- Tag runtime-injected Tailwind <style> elements with data-naizo-strip="true" -->
  <script>
    new MutationObserver((records) => {
      for (const rec of records) {
        for (const node of rec.addedNodes) {
          if (
            node instanceof HTMLStyleElement &&
            node.id !== 'app-styles' &&
            node.id !== '__naizodb_styles__'
          ) {
            node.setAttribute('data-naizo-strip', 'true');
          }
        }
      }
    }).observe(document.head, { childList: true });
  </script>
  <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
  <script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.js" defer></script>
</head>
```

---

## 3. Basecoat UI (`basecoat-css`) — Clean `"theme": "system"` Sync & `.select` Reset

[Basecoat UI](https://basecoatui.com/) (`basecoat-css`) styles semantic classes (`.card`, `.btn`, `.input`, `.select`, `.textarea`, `.badge`, `.dialog`) and activates dark mode when `<html>` has `.dark`:

1. Store `"theme": "system"` in `#naizodb` and compute effective darkness via `matchMedia('(prefers-color-scheme: dark)')` – calling `Naizo.setField('theme', next)` **only** inside the toggle button's `'click'` handler so initial boot never dirties the baseline state or reveals `↺ Reset` prematurely.
2. When loading `basecoat.cdn.min.css` standalone without Tailwind Preflight, set `appearance: none; -webkit-appearance: none;` on `.select` so the native OS arrow never double-renders over Basecoat's built-in SVG chevron:

```html
<!doctype html>
<html lang="en" data-theme="system" naizo-id="studio-slug">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Studio Title</title>
    <script id="naizodb" type="application/json">
      {
        "_meta": { "id": "studio-slug" },
        "fields": { "studio_title": "Inventory Studio", "theme": "system" },
        "lists": { "cards": [] },
        "custom": {}
      }
    </script>
    <link
      rel="stylesheet"
      href="https://cdn.jsdelivr.net/npm/basecoat-css@1.0.2/dist/basecoat.cdn.min.css"
    />
    <style>
      .select {
        appearance: none;
        -webkit-appearance: none;
      }
    </style>
    <script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.js" defer></script>
  </head>
  <body>
    <header class="topbar">
      <h1 contenteditable="true" naizo="studio_title">Inventory Studio</h1>
      <button id="theme-toggle-btn" type="button" class="btn-sm-outline" naizo-ignore>
        Theme: <span id="theme-label">Auto</span>
      </button>
    </header>

    <script>
      const darkMq = window.matchMedia('(prefers-color-scheme: dark)');
      function applyStudioTheme() {
        const pref = String(Naizo.getField('theme') || 'system');
        const isDark = pref === 'dark' || (pref === 'system' && darkMq.matches);
        document.documentElement.classList.toggle('dark', isDark);
        document.documentElement.dataset.theme = pref;
        const labelEl = document.getElementById('theme-label');
        if (labelEl) {
          labelEl.textContent = pref === 'system' ? 'Auto' : pref === 'dark' ? 'Dark' : 'Light';
        }
      }
      document.getElementById('theme-toggle-btn').addEventListener('click', () => {
        const cur = String(Naizo.getField('theme') || 'system');
        const next = cur === 'system' ? 'dark' : cur === 'dark' ? 'light' : 'system';
        Naizo.setField('theme', next);
      });
      darkMq.addEventListener('change', applyStudioTheme);
      window.addEventListener('naizo:hydrate', applyStudioTheme);
      window.addEventListener('naizo:change', applyStudioTheme);
      window.Naizo?.ready(applyStudioTheme);
    </script>
  </body>
</html>
```

---

## 4. Lucide Icons, Mermaid Diagrams, & Prism / Highlight.js

Libraries like `lucide.createIcons()`, `mermaid.render()`, and `hljs.highlightElement()` mutate or replace placeholder nodes. Keep a permanent `[naizo-ignore]` source wrapper (or `#naizodb` field) and render generated markup into a `data-naizo-strip="true"` child so exported HTML stays lightweight and re-hydrates cleanly:

### (a) Reusable Lucide Icon Slot Helper

```html
<script src="https://cdn.jsdelivr.net/npm/lucide@latest/dist/umd/lucide.min.js" defer></script>

<button type="button" class="btn">
  <span data-icon="sparkles" naizo-ignore aria-hidden="true"></span>
  Generate Summary
</button>

<script>
  function renderLucideSlots(root = document) {
    if (!window.lucide) return;
    root.querySelectorAll('[data-icon]').forEach((slot) => {
      const name = slot.getAttribute('data-icon');
      if (!name || slot.dataset.renderedIcon === name) return;
      slot.dataset.renderedIcon = name;
      const mount = document.createElement('span');
      mount.setAttribute('data-naizo-strip', 'true');
      const placeholder = document.createElement('i');
      placeholder.setAttribute('data-lucide', name);
      mount.appendChild(placeholder);
      slot.replaceChildren(mount);
      window.lucide.createIcons({ root: mount });
    });
  }

  function refreshIcons() {
    document.querySelectorAll('[data-icon]').forEach((slot) => {
      if (!slot.firstElementChild) delete slot.dataset.renderedIcon;
    });
    renderLucideSlots();
  }

  window.addEventListener('naizo:hydrate', refreshIcons);
  window.addEventListener('naizo:change', refreshIcons);
  window.Naizo?.ready(refreshIcons);
</script>
```

### (b) Live `#naizodb`-Backed Mermaid Diagram & Syntax-Highlighted Code Preview

```html
<script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js" defer></script>

<label>
  Architecture Diagram (Mermaid)
  <textarea id="diagram-input" naizo="diagram_src" rows="5">
flowchart LR
  Browser["Browser DOM"] <--> DB["#naizodb JSON"]
  DB <--> Agent["AI Agent on Disk"]
  </textarea>
</label>

<!-- Stripped on exportHTML() / Save to PC; re-rendered cleanly from #naizodb on boot -->
<div id="mermaid-preview" data-naizo-strip="true"></div>

<script>
  let mermaidSeq = 0;
  async function syncMermaidPreview() {
    const out = document.getElementById('mermaid-preview');
    const src = String(Naizo.getField('diagram_src') ?? '').trim();
    if (!out || !window.mermaid || !src || out.dataset.lastSrc === src) return;
    out.dataset.lastSrc = src;
    window.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict' });
    try {
      const { svg } = await window.mermaid.render(`mmd-${++mermaidSeq}`, src);
      out.innerHTML = svg;
    } catch (err) {
      out.textContent = `Diagram syntax error: ${err?.message || err}`;
    }
  }

  window.addEventListener('naizo:hydrate', syncMermaidPreview);
  window.addEventListener('naizo:change', (e) => {
    if (!e.detail?.key || e.detail.key === 'diagram_src' || e.detail.scope === 'batch') {
      void syncMermaidPreview();
    }
  });
  window.Naizo?.ready(syncMermaidPreview);
</script>
```

_(Apply the exact same rule for **Prism** or **Highlight.js**: store raw code in `<textarea naizo="snippet">` or `data-code` and render tokenized `<span class="hljs-*">` spans into an adjacent `<pre data-naizo-strip="true"><code>` preview.)_

---

## 5. Chart.js & Interactive `<canvas>` Widgets

Wrap the chart in `<div id="velocity-chart-shell" naizo-ignore>`, mount `<canvas>` inside a `data-naizo-strip="true"` stage recreated on boot (so inline pixel dimensions never bake into exported HTML), and call `chart.update('none')` in place instead of destroying and recreating the `Chart` instance on every edit:

```html
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.8/dist/chart.umd.min.js" defer></script>

<div id="velocity-chart-shell" class="chart-shell" naizo-ignore style="height: 240px"></div>

<script>
  let velocityChart = null;

  function syncVelocityChart() {
    const shell = document.getElementById('velocity-chart-shell');
    if (!shell || !window.Chart) return;
    const tasks = Naizo.getList('tasks');
    const doneCount = tasks.filter((t) => Boolean(t.done)).length;
    const openCount = tasks.length - doneCount;

    if (!velocityChart || !shell.contains(velocityChart.canvas)) {
      const mount = document.createElement('div');
      mount.setAttribute('data-naizo-strip', 'true');
      mount.style.height = '100%';
      const canvas = document.createElement('canvas');
      mount.appendChild(canvas);
      shell.replaceChildren(mount);
      velocityChart = new window.Chart(canvas, {
        type: 'doughnut',
        data: {
          labels: ['Completed', 'Open'],
          datasets: [{ data: [doneCount, openCount], backgroundColor: ['#10b981', '#e5e0d8'] }],
        },
        options: { responsive: true, maintainAspectRatio: false, animation: false },
      });
      return;
    }

    velocityChart.data.datasets[0].data = [doneCount, openCount];
    velocityChart.update('none');
  }

  window.addEventListener('naizo:hydrate', syncVelocityChart);
  window.addEventListener('naizo:change', syncVelocityChart);
  window.Naizo?.ready(syncVelocityChart);
</script>
```

---

## 6. `file://`-Portable Interactive Maps (`OpenLayers` `ol@v10.8.0`)

When a visitor downloads a `naizo.js` app via **`⬇ Save to PC`** and opens it over `file://`, the browser sends `Origin: null`:

- Vector-GL map SDKs that spawn `blob:` Web Workers or require domain-restricted API tokens fail under `file://` (`Origin: null`).
- **OpenLayers (`ol@v10.8.0`, BSD-2-Clause)** renders 2D canvas tiles directly on the main thread with zero API keys, works over both `https://` and `file://`, and strips cleanly on export when mounted inside a `data-naizo-strip="true"` child of `#map-frame` (`naizo-ignore`). Load `naizo.js` before `ol.js` in `<head>` and set `naizo-pill-corner="bottom-left"` if map attribution sits at `bottom-right`:

```html
<head>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/ol@v10.8.0/ol.css" />
  <script src="https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.js" defer></script>
  <script src="https://cdn.jsdelivr.net/npm/ol@v10.8.0/dist/ol.js" defer></script>
</head>

<body>
  <div id="map-frame" class="map-frame" naizo-ignore style="height: 360px; position: relative">
    <div id="map-offline-fallback" data-naizo-strip="true" hidden>
      Map tiles unavailable offline – coordinates remain editable below.
    </div>
  </div>

  <script>
    let mapInstance = null;
    let pinFeature = null;

    function ensureMapMounted() {
      if (typeof window.Naizo === 'undefined') return;
      const frame = document.getElementById('map-frame');
      if (!frame) return;
      if (typeof window.ol === 'undefined') {
        const fb = document.getElementById('map-offline-fallback');
        if (fb) fb.hidden = false;
        return;
      }
      if (mapInstance && frame.querySelector('#map-canvas')) return;

      const canvasHost = document.createElement('div');
      canvasHost.id = 'map-canvas';
      canvasHost.setAttribute('data-naizo-strip', 'true');
      canvasHost.style.cssText = 'width: 100%; height: 100%;';
      frame.replaceChildren(canvasHost);

      const lat = Number(Naizo.getField('latitude') ?? 36.2478);
      const lon = Number(Naizo.getField('longitude') ?? 137.6356);
      const center = window.ol.proj.fromLonLat([lon, lat]);

      pinFeature = new window.ol.Feature({ geometry: new window.ol.geom.Point(center) });
      mapInstance = new window.ol.Map({
        target: canvasHost,
        layers: [
          new window.ol.layer.Tile({
            source: new window.ol.source.XYZ({
              url: 'https://{a-c}.tile.opentopomap.org/{z}/{x}/{y}.png',
              crossOrigin: null, // Avoid tainting tiles when Origin: null on file://
              maxZoom: 17,
            }),
          }),
          new window.ol.layer.Vector({
            source: new window.ol.source.Vector({ features: [pinFeature] }),
          }),
        ],
        view: new window.ol.View({ center, zoom: 12 }),
      });

      mapInstance.on('singleclick', (evt) => {
        const [nextLon, nextLat] = window.ol.proj.toLonLat(evt.coordinate);
        pinFeature.getGeometry().setCoordinates(evt.coordinate);
        Naizo.batch(() => {
          Naizo.setField('latitude', Number(nextLat.toFixed(4)));
          Naizo.setField('longitude', Number(nextLon.toFixed(4)));
        });
      });
    }

    window.addEventListener('naizo:hydrate', ensureMapMounted);
    window.Naizo?.ready(ensureMapMounted);
  </script>
</body>
```

- **Pairing maps with live HTTP feeds & saved route pins:** See [`data-and-apis.md`](data-and-apis.md) (§3 Multi-Provider CORS API Chains & 1-click `Naizo.setList('route', [])` clear/undo) and [`../blueprints.md`](../blueprints.md) (`weather`).

---

## 7. `canvas-confetti` & PapaParse (`file://` Worker Rules)

- **`canvas-confetti`:** Calling global `confetti()` appends an untagged fixed `<canvas>` to `document.body` that bakes into `⬇ Save to PC` mid-animation. Mount `<canvas id="fx-canvas" naizo-strip>` once and pass `{ resize: true, useWorker: false }` to `confetti.create(canvas, ...)` so `file://` CSP/Worker rules never block playback:

```html
<canvas
  id="fx-canvas"
  naizo-strip
  aria-hidden="true"
  style="position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 9990"
></canvas>
<script
  src="https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js"
  defer
></script>

<script>
  let fireConfetti = null;
  function celebrateMilestone() {
    if (!window.confetti || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = document.getElementById('fx-canvas');
    if (!canvas) return;
    if (!fireConfetti) {
      fireConfetti = window.confetti.create(canvas, { resize: true, useWorker: false });
    }
    fireConfetti({ particleCount: 55, spread: 68, origin: { y: 0.65 } });
  }
</script>
```

- **PapaParse (`papaparse@5.4.1`):** Keep `worker: false` (the default) when parsing local CSV strings on `file://` so `Blob:` worker restrictions never interfere; see [`data-and-apis.md`](data-and-apis.md) for the complete idempotent `rowHash` + `Naizo.setList()` ingestion recipe.

---

## 8. Pitfalls to Avoid & Why

- **Putting `naizo-strip` on your app's own `<script>` or `<style>` tags:** `naizo-strip` removes the element on `⬇ Save to PC` (`Naizo.downloadHTML()`). Reserve `naizo-strip` strictly for **hosted-only** scripts (such as web analytics) or **regenerable runtime output**.
- **Letting `mermaid.initialize({ startOnLoad: true })` mutate `<pre class="mermaid">` directly:** Destroys the Mermaid source text in the DOM, so `⬇ Save to PC` saves a frozen `<svg>` that cannot be edited or re-rendered in dark mode. Always keep source text separate from the `data-naizo-strip` preview node.
- **Destroying and `new Chart()`-ing on every `naizo:change` keystroke:** Causes canvas flicker, resets hover tooltips, and leaks `ResizeObserver` instances. Update `chart.data` and call `chart.update('none')` in place.
- **Setting `crossOrigin: 'anonymous'` unconditionally on map tile layers:** Tile servers without `Access-Control-Allow-Origin: *` fail to load images on `file://` (`Origin: null`) when `crossOrigin: 'anonymous'` is forced. Keep `crossOrigin: null` unless reading pixels via `canvas.toDataURL()`.
