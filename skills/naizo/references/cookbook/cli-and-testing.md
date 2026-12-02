# Surgical CLI Pipelines (Node.js, Python, `gws`) & Playwright Verification

Use this guide when seeding or updating `<script id="naizodb">` from **CLI scripts (`node`, `python3`, `gws`, `.xlsx`, CSV)** on disk or writing **automated real-browser Playwright tests** for **`naizo.js`** applications.

---

## 1. Quoted-Attribute-Safe Surgical `#naizodb` CLI Readers & Writers

Because `<script id="naizodb" type="application/json">` is plain UTF-8 JSON inside `<head>`, CLI scripts and AI agents can pull rows from Google Sheets (`gws`), `.xlsx` workbooks, or CSV files and update `#naizodb` surgically on disk without touching `<body>` layout or styles:

- **Skip HTML comments & preceding raw-text/RCDATA blocks:** Both regexes below skip `<!-->`, `<!--->`, `<!-- ... -->`, `<!-- ... --!>`, and preceding `<script>`, `<style>`, `<title>`, or `<textarea>` blocks while handling quoted `>` or `id="naizodb"` inside earlier attributes.
- **Escape `<` as `\u003c` and slice around `match.index`:** Ensures `</script>` or `<!--` in cell text never breaks HTML parsing, and `$1` / `$&` / `$$` in user notes are never expanded as regex replacement tokens.

### (a) Google Workspace CLI (`gws`) + Node.js Surgical `#naizodb` Update

```bash
# 1. Export sheet values via Google Workspace CLI (gws) to a scratch JSON file
gws sheets spreadsheets values get \
  --params '{"spreadsheetId": "YOUR_SHEET_ID", "range": "Tracker!A1:H200"}' \
  > /tmp/sheet-values.json

# 2. Transform rows and surgically update <script id="naizodb"> (escaping '<' as \u003c)
node -e '
const fs = require("fs");
const htmlPath = "studio.html";
const sheet = JSON.parse(fs.readFileSync("/tmp/sheet-values.json", "utf8"));
const [headers = [], ...rows] = sheet.values || [];

const items = rows
  .filter((r) => r.some((cell) => String(cell || "").trim() !== ""))
  .map((r, idx) => {
    const obj = Object.fromEntries(headers.map((h, i) => [h.trim(), String(r[i] ?? "").trim()]));
    return {
      id: `row-${idx + 1}`,
      name: obj["Name"] || "Untitled",
      owner: obj["Owner"] || "",
      status: obj["Status"] || "",
      notes: obj["Notes"] || "",
    };
  });

const html = fs.readFileSync(htmlPath, "utf8");
const re = /<!---?>|<!--[\s\S]*?--!?>|(<script(?=[>\s/])(?:[^>"\x27]|"[^"]*"|\x27[^\x27]*\x27)*(?<=[\s/"\x27])id\s*=\s*(?:"naizodb"|\x27naizodb\x27|naizodb(?=[>\s/]))(?:[^>"\x27]|"[^"]*"|\x27[^\x27]*\x27)*>)([\s\S]*?)(<\/script(?=[>\s/])[^>]*>)|<(script|style|title|textarea)(?=[>\s/])(?:[^>"\x27]|"[^"]*"|\x27[^\x27]*\x27)*>[\s\S]*?<\/\4(?=[>\s/])[^>]*>/gi;
let match;
while ((match = re.exec(html)) && !match[1]) {}
if (!match) throw new Error("Missing #naizodb block");

const db = JSON.parse(match[2]);
db.lists.cards = items;
db._meta = { ...db._meta, updatedAt: new Date().toISOString() };

const json = JSON.stringify(db, null, 2).replace(/</g, "\\u003c");
// Slice around match.index so HTML comments stay intact and "$1" / "$&" in cell data is never expanded
const next = `${html.slice(0, match.index)}${match[1]}\n${json}\n${match[3]}${html.slice(match.index + match[0].length)}`;
fs.writeFileSync(htmlPath, next, "utf8");
'
```

### (b) Python 3 Surgical `#naizodb` Writer (for `.csv` or `openpyxl` `.xlsx` Pipelines)

```python
import csv
import datetime as dt
import json
import pathlib
import re

html_path = pathlib.Path("studio.html")
db_re = re.compile(
    r"""<!---?>|<!--[\s\S]*?--!?>|(<script(?=[>\s/])(?:[^>"']|"[^"]*"|'[^']*')*(?<=[\s/"'])id\s*=\s*(?:"naizodb"|'naizodb'|naizodb(?=[>\s/]))(?:[^>"']|"[^"]*"|'[^']*')*>)([\s\S]*?)(</script(?=[>\s/])[^>]*>)|<(script|style|title|textarea)(?=[>\s/])(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?</\4(?=[>\s/])[^>]*>""",
    re.IGNORECASE,
)

with open("seed.csv", newline="", encoding="utf-8-sig") as f:
    cards = [
        {"id": f"c-{i}", "name": row["Name"].strip(), "status": row.get("Status", "").strip()}
        for i, row in enumerate(csv.DictReader(f), start=1)
        if row.get("Name", "").strip()
    ]

html = html_path.read_text(encoding="utf-8")
match = next((m for m in db_re.finditer(html) if m.group(1)), None)
if not match:
    raise RuntimeError("Missing #naizodb block")

db = json.loads(match.group(2))
db.setdefault("lists", {})["cards"] = cards
db.setdefault("_meta", {})["updatedAt"] = dt.datetime.now(dt.timezone.utc).isoformat()

payload = json.dumps(db, indent=2, ensure_ascii=False).replace("<", "\\u003c")
updated = f"{html[:match.start()]}{match.group(1)}\n{payload}\n{match.group(3)}{html[match.end():]}"
html_path.write_text(updated, encoding="utf-8")
```

---

## 2. Automated Real-Browser Playwright Verification for `naizo.js` Applications

When verifying a `naizo.js` HTML file in Playwright (over `file://` or a non-watching `node:http` `http://127.0.0.1` server):

1. **Attach `page.on('pageerror')` and `page.on('console')` before `page.goto()`:** Automatically catches `<script defer>` vs. inline `<script>` parser-order `ReferenceError`s, missing `<select>` options, invalid JSON values, and runaway `naizo:change` cycles.
2. **Account for per-key 3-way FNV-1a merge (`naizodb_disk_hash_<key>`):** If an earlier unlinked run edited `lists.cards` in `localStorage`, editing _another_ key in `<script id="naizodb">` on disk merges with cached `lists.cards`. Use a fresh `browser.newContext()` or run `localStorage.clear()` / `window.Naizo.reset()` when testing fresh disk defaults.
3. **Wait for `window.Naizo.ready()` before asserting hydrated DOM:** Ensures `<script defer>` hydration has completed.
4. **Pierce `#__naizodb_host__` Shadow DOM natively:** Playwright's default CSS locators (`page.locator('#__naizodb_host__ #status')`) pierce open Shadow DOM automatically:

```javascript
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

test('hydrates studio cleanly with zero pageerror/console warnings, resets cached edits, and exports clean HTML', async ({
  page,
}) => {
  const warnings = [];
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'warning' || msg.type() === 'error') warnings.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  const fileUrl = pathToFileURL(path.resolve('studio.html')).href;
  await page.goto(fileUrl);

  // 1. Wait until window.Naizo has completed initial hydration
  await page.waitForFunction(() => Boolean(window.Naizo));
  await page.evaluate(() => new Promise((resolve) => window.Naizo.ready(() => resolve(true))));

  // 2. Ensure clean disk baseline if reusing a persistent browser profile
  await page.evaluate(() => window.Naizo.reset());

  // 3. Pierce #__naizodb_host__ Shadow DOM automatically
  await expect(page.locator('#__naizodb_host__ #status')).toContainText('Browser Cache');
  await expect(page.locator('#__naizodb_host__ #reset')).toBeHidden();

  // 4. Mutate a bound input, verify unlinked Reset appears, and check clean exportHTML()
  await page
    .locator('[naizo-list="cards"] [naizo-item] input[naizo="name"]')
    .first()
    .fill('Updated');
  await expect(page.locator('#__naizodb_host__ #reset')).toBeVisible();

  const exported = await page.evaluate(() => window.Naizo.exportHTML());
  expect(exported).toContain('"Updated"');
  expect(exported).not.toContain('__naizodb_host__');
  expect(exported).not.toContain('data-naizo-strip');

  expect(warnings).toEqual([]);
  expect(errors).toEqual([]);
});
```

---

## 3. Pitfalls to Avoid & Why

- **Using string replacement `html.replace(re, '$1\n' + json + '\n$3')` in Node.js CLI scripts:** JavaScript treats `$&`, `$1`, and `$$` inside a replacement pattern string as regex capture tokens, silently corrupting user notes containing dollar amounts (`$100`) or shell variables. Advance past HTML comments and preceding raw-text/RCDATA blocks via `while ((match = re.exec(html)) && !match[1]) {}` and slice around `match.index` (`${html.slice(0, match.index)}${match[1]}\n${json}\n${match[3]}${html.slice(match.index + match[0].length)}`) rather than passing a replacement pattern string to `.replace()`.
- **Forgetting `.replace(/</g, '\\u003c')` when writing `#naizodb` from Python or Node:** A literal `</script>` or `<!--` inside an imported CSV cell prematurely terminates `<script id="naizodb">` and breaks HTML parsing.
- **Serving Playwright disk-linked tests through file-watching live-reload dev servers (`Vite`, `Live Server`, `BrowserSync`):** Every surgical `#naizodb` disk write triggers a full page reload loop. Use `file://` or a zero-watcher `node:http` static server on `127.0.0.1`.
