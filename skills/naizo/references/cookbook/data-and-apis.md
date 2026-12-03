# Offline CSV Ingestion, Clipboard Exporters, Live APIs, & Webhooks

Use this guide when building **`naizo.js`** applications that import local **CSV / spreadsheet files** offline, copy formatted **Slack reports or Google Sheets TSV rows** to the clipboard, query **multi-provider CORS HTTP APIs** via `Naizo.fetch()`, or push `#naizodb` payloads via declarative **`naizo-get` / `naizo-post`** webhooks.

---

## 1. `file://`-Safe Drag-and-Drop CSV Import (`FileReader` + `rowHash` Deduplication + `Naizo.setList()`)

Reading local files via `<input type="file">` or drag-and-drop (`e.dataTransfer.files[0]`) + `file.text()` works 100% offline on `file://` with zero CORS restrictions.

To make repeated CSV imports **idempotent** (appending only unseen rows without duplicating items or wiping human triage edits) and **instant** (zero `O(N)` render storms):

1. Compute a deterministic **`rowHash`** fingerprint (`hashRowIdentity(`${timestamp}|${submitter}|${name}`)`) for each CSV row.
2. Skip rows whose `rowHash` already exists in `Naizo.getList('raw_records')`.
3. Commit the combined array in **one single pass** via **`Naizo.setList('raw_records', nextRows)`** – never call `Naizo.addItem()` inside a 100-row loop.

```html
<script src="https://cdn.jsdelivr.net/npm/papaparse@5.4.1/papaparse.min.js" defer></script>

<div id="csv-dropzone" class="dropzone" naizo-ignore>
  <p>
    Drop a CSV export here, or
    <label>
      <input id="csv-file-input" type="file" accept=".csv,text/csv" hidden />
      <span>browse files</span>
    </label>
  </p>
  <p id="csv-import-status"></p>
</div>

<script>
  function hashRowIdentity(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return 'r-' + (h >>> 0).toString(16).padStart(8, '0');
  }

  function ingestCsvText(csvText) {
    if (!window.Papa) return;
    const parsed = window.Papa.parse(csvText, { header: true, skipEmptyLines: 'greedy' });
    const existing = Naizo.getList('raw_records');
    const seen = new Set(existing.map((r) => String(r.rowHash || '')));
    const additions = [];

    for (const row of parsed.data) {
      const timestamp = String(row['Timestamp'] ?? '').trim();
      const submitter = String(row['Email Address'] ?? row['Owner'] ?? '').trim();
      const name = String(row['Tool Name'] ?? row['Name'] ?? '').trim();
      if (!name) continue;

      const rowHash = hashRowIdentity(
        `${timestamp}|${submitter.toLowerCase()}|${name.toLowerCase()}`,
      );
      if (seen.has(rowHash)) continue;
      seen.add(rowHash);
      additions.push({
        id: rowHash,
        rowHash,
        timestamp,
        submitter,
        name,
        notes: String(row['Notes'] ?? '').trim(),
      });
    }

    if (additions.length > 0) {
      // Single-pass validated update: 1 DOM pass, 1 persistence write, 1 naizo:change event
      Naizo.setList('raw_records', [...existing, ...additions]);
    }
    document.getElementById('csv-import-status').textContent =
      `Added ${additions.length} new rows (${parsed.data.length - additions.length} duplicates skipped).`;
  }

  const dropzone = document.getElementById('csv-dropzone');
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.dataset.dragover = 'true';
  });
  dropzone.addEventListener('dragleave', () => {
    delete dropzone.dataset.dragover;
  });
  dropzone.addEventListener('drop', async (e) => {
    e.preventDefault();
    delete dropzone.dataset.dragover;
    const file = e.dataTransfer?.files?.[0];
    if (file) ingestCsvText(await file.text());
  });
  document.getElementById('csv-file-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (file) ingestCsvText(await file.text());
    e.target.value = '';
  });
</script>
```

---

## 2. Slack Markdown & Google Sheets TSV Clipboard Exporters (`file://`-Safe Fallback)

Single-file tools shine when humans can paste structured results straight into Slack or Google Sheets in 1 click:

- **Sanitize TSV cells:** Collapse `\t` and `\r?\n` inside cell values (`val.replace(/[\t\r\n]+/g, ' ').trim()`) so multi-line `<textarea>` notes never split into extra spreadsheet rows or shift columns on paste.
- **Provide a `data-naizo-strip` clipboard fallback:** `navigator.clipboard.writeText()` can reject on restricted `file://` contexts; fall back to a temporary `<textarea data-naizo-strip="true">` removed immediately after `document.execCommand('copy')`:

```javascript
async function copyTextSafe(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback on restricted file:// contexts
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('data-naizo-strip', 'true');
  ta.style.cssText = 'position: fixed; left: -9999px; top: 0; opacity: 0;';
  document.body.appendChild(ta);
  ta.select();
  try {
    return document.execCommand('copy');
  } finally {
    ta.remove();
  }
}

function cleanTsvCell(val) {
  return String(val ?? '')
    .replace(/[\t\r\n]+/g, ' ')
    .trim();
}

function buildSheetsTsv(cards, includeHeader = true) {
  const cols = ['Name', 'Owner', 'Status', 'Readiness', 'Link', 'Notes'];
  const lines = cards.map((c) =>
    [c.name, c.owner, c.status, c.readiness, c.link, c.notes].map(cleanTsvCell).join('\t'),
  );
  return (includeHeader ? [cols.join('\t'), ...lines] : lines).join('\n');
}

function buildSlackAllocationReport(months) {
  return months
    .map((m) => {
      const active = (m.allocations || []).filter((a) => Number(a.pct) > 0);
      const bullets = active.map((a) => `• ${a.project}: ${a.pct}%`).join('\n');
      return `*${m.label}*\n${bullets || '• _No allocations recorded_'}`;
    })
    .join('\n\n');
}
```

---

## 3. Multi-Provider CORS API Chains (`Origin: null` `file://` Rules & Non-Mutating `Naizo.fetch()`)

When a local `.html` file runs over `file://`, the browser sends `Origin: null` (requiring `Access-Control-Allow-Origin: *` to read HTTP responses and blocking relative `fetch('./data.json')`). When pulling live forecasts, geocoding, or telemetry feeds (pair with [`external-libraries.md`](external-libraries.md) §6 when mounting a `file://`-portable OpenLayers map):

1. **Call `await Naizo.fetch(url)` without `options.into`:** Omitting `options.into` drives the Status Pill's rightmost `#net` wired-globe indicator (`API active` emerald sweep → `API idle` or `API request failed`), suppresses thrown exceptions (`{ ok, status, data, error }`), and **never mutates `#naizodb`** – keeping transient API arrays out of your saved `.html` file until promoted.
2. **Chain CORS-enabled providers with sequence-token cancellation (`++activeReqId`):** Prevents slower earlier requests from overwriting newer user clicks.
3. **Promote items selectively & support 1-click clear/undo via `Naizo.setList('route', [])`:**

```javascript
let activeReqId = 0;
let latestScoutedForecast = null;
let clearedRouteBackup = null;

function asJsonObject(payload) {
  if (payload && typeof payload === 'object') return payload;
  if (typeof payload === 'string') {
    try {
      return JSON.parse(payload);
    } catch {
      return null;
    }
  }
  return null;
}

const PROVIDERS = [
  {
    name: 'Open-Meteo',
    buildUrl: (lat, lon) =>
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,wind_speed_10m`,
    normalize: (raw) => {
      const json = asJsonObject(raw);
      if (!json?.current) return null;
      return {
        source: 'Open-Meteo',
        elevation_m: typeof json.elevation === 'number' ? Math.round(json.elevation) : null,
        temp_c: Number(json.current.temperature_2m),
        wind_kmh: Number(json.current.wind_speed_10m),
      };
    },
  },
  {
    name: 'wttr.in',
    buildUrl: (lat, lon) => `https://wttr.in/${lat},${lon}?format=j1`,
    normalize: (raw) => {
      const json = asJsonObject(raw);
      const cur = json?.current_condition?.[0];
      if (!cur) return null;
      return {
        source: 'wttr.in',
        elevation_m: null,
        temp_c: Number(cur.temp_C),
        wind_kmh: Number(cur.windspeedKmph),
      };
    },
  },
];

async function refreshLiveFeed(lat, lon) {
  const reqId = ++activeReqId;
  for (const provider of PROVIDERS) {
    const res = await Naizo.fetch(provider.buildUrl(lat, lon)); // Non-mutating when into is omitted
    if (reqId !== activeReqId) return;
    if (!res.ok) continue;
    const normalized = provider.normalize(res.data);
    if (normalized) {
      latestScoutedForecast = normalized;
      if (normalized.elevation_m !== null) {
        Naizo.setField('elevation_m', normalized.elevation_m);
      }
      renderForecastPreview(normalized);
      return;
    }
  }
}

function clearSavedRouteWithUndo(undoBtn) {
  const current = Naizo.getList('route');
  if (current.length === 0) return;
  clearedRouteBackup = structuredClone(current);
  Naizo.setList('route', []);
  if (undoBtn) undoBtn.hidden = false;
}
```

---

## 4. Declarative `naizo-get` / `naizo-post` Webhooks & `#selector` Receipt Rules

Pair declarative `naizo-post` / `naizo-get` buttons (`naizo-into="#api-receipt"` writes plain `textContent` safely without mutating `#naizodb`; add `naizo-cors="no-cors"` without `naizo-into` for blind webhooks that omit CORS headers) with a `'naizo:fetch'` listener that formats a timestamped receipt:

```html
<button
  type="button"
  naizo-post="https://httpbin.org/post"
  naizo-body="db"
  naizo-path="url"
  naizo-into="#api-receipt"
>
  Sync Route Snapshot
</button>
<p id="api-receipt">Ready to sync.</p>

<script>
  window.addEventListener('naizo:fetch', (e) => {
    const { ok, method, status, target } = e.detail || {};
    if (target !== '#api-receipt') return;
    const receiptEl = document.getElementById('api-receipt');
    if (!receiptEl) return;
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    receiptEl.textContent = ok
      ? `✓ ${method} succeeded (${status}) at ${stamp}`
      : `⚠ ${method} failed (${status || 'network/CORS'}) — check DevTools Network tab`;
  });
</script>
```

---

## 5. Pitfalls to Avoid & Why

- **Looping `Naizo.addItem()` or `Naizo.removeItem()` across 100+ imported CSV rows:** Fires `O(N)` synchronous DOM clones, full-DB `JSON.stringify` passes, and `naizo:change` events on half-populated arrays. Build the array in memory and call `Naizo.setList(name, rows)` once.
- **Putting `naizo-ignore` (or `data-naizo-ignore`) on a `naizo-into="#selector"` target:** `naizo.js`'s selector writer skips `[naizo-ignore]` and `[naizo-strip]` subtrees so custom widgets stay isolated from declarative writes; adding `naizo-ignore` to `<p id="api-receipt">` causes `naizo-into="#api-receipt"` to fail (`Target selector "#api-receipt" matched no elements`) and latches `#net` Red even on HTTP `200`. Leave `<p id="api-receipt">` without `naizo-ignore` – unbound elements without `naizo="key"` already stay out of `#naizodb`.
- **Passing `{ into: 'db' }` to `Naizo.fetch()` for third-party REST APIs:** `{ into: 'db' }` expects a `{ _meta, fields, lists, custom }` `NaizoDatabase` object (and endpoints returning a top-level `"fields"` key like Jira/Airtable would clobber `store`). Omit `options.into` when fetching external API JSON in JavaScript, then write normalized values via `Naizo.setField()` / `Naizo.setList()`.
- **Mutating `db.lists.raw_records` destructively during deduplication:** Destroys original CSV provenance so mistakes cannot be un-merged. Keep `raw_records` immutable and record human triage decisions in `db.custom` or a separate canonical list.
