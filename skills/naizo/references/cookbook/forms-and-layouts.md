# Dense Multi-Column Forms, Triage States, `<dialog>` Modals, & Pill Clearance

Use this framework-free guide whenever a **`naizo.js`** application renders dense multi-column `<select>` / `<textarea>` card grids, audit/triage checklists with distinct empty vs. clarified states, native HTML `<dialog>` modals, or fixed bottom toolbars/toasts.

---

## 1. CSS Grid Track Containment (`min-width: 0` on `<select>` & Grid Cells)

Native `<select>` intrinsic width equals its longest `<option>` label. Without explicit track containment, a single long `<option>` blows out `1fr` CSS Grid columns on `600px` split-screen windows:

```css
/* 1. Reserve bottom clearance so cards and buttons never sit under the Status Pill */
body {
  padding-bottom: 6rem;
}

/* 2. Strict CSS Grid track containment for inputs, selects, and textareas */
.field-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 0.85rem;
}

.field-grid > *,
.field-cell,
.field-label,
.field-grid input:not([type='checkbox']):not([type='radio']),
.field-grid select,
.field-grid textarea {
  min-width: 0;
  max-width: 100%;
  width: 100%;
  box-sizing: border-box;
}

/* Span full row cleanly at any column count without forcing an implicit 2nd column on mobile */
.field-span-full {
  grid-column: 1 / -1;
}
```

- **Never set `display: block` on `<select>`:** Chromium's internal `<select>` shadow layout uses `inline-flex`; overriding it with `display: block` can wrap the dropdown caret onto a second line. Use `width: 100%; min-width: 0; max-width: 100%;` instead.
- **Use `.field-span-full { grid-column: 1 / -1 }`:** Hardcoding `grid-column: span 2` forces CSS Grid to create an implicit second track on narrow mobile viewports; `1 / -1` spans active tracks cleanly.

---

## 2. Top-Aligned, Manually Resizable Side-by-Side `<textarea>` Controls

CSS resets or UI sheets that set `field-sizing: content` make side-by-side textareas uneven in height, while `flex: 1` inside a column `<label>` locks `flex-basis` and disables the browser's drag-resize handle:

```css
.field-label {
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  gap: 0.35rem;
}

.field-label > textarea,
textarea.fixed-textarea {
  field-sizing: fixed;
  resize: vertical;
  min-height: 5.25rem;
  /* Never set flex: 1 here — flex: 1 locks height and breaks vertical drag-resizing */
}
```

---

## 3. Unmistakable Empty vs. Filled vs. Clarified Triage Styling

In audit, inventory, and triage boards, users need to distinguish unset fields from verified values immediately:

1. **Include `<option value="">— Empty (not set) —</option>` on every nullable `<select naizo="key">`:** While `naizo.js` renders `""` / `null` unselected (`selectedIndex = -1`), an explicit `<option value="">` lets users intentionally clear a choice back to `""`.
2. **Use explicit empty markers in `placeholder`:** Use `placeholder="— Empty (not set) —"` in muted italic rather than realistic example strings (`placeholder="https://github.com/org/repo"`), which look like real saved data at a glance.
3. **Sync `data-filled="true|false"` idempotently** and batch per-card bulk actions with `Naizo.batch()`:

```css
input::placeholder,
textarea::placeholder {
  font-style: italic;
  opacity: 0.65;
}

.field-cell[data-filled='false'] input:not([type='checkbox']),
.field-cell[data-filled='false'] select,
.field-cell[data-filled='false'] textarea {
  border-style: dashed;
}

.field-cell[data-clarified='true'] {
  border-left: 3px solid #10b981;
  padding-left: 0.6rem;
}
```

```html
<div id="cards-list" naizo-list="cards" naizo-no-controls>
  <template naizo-template>
    <article class="card" naizo-item>
      <header class="card-header">
        <h3 naizo="name"></h3>
        <button type="button" data-action="clarify-filled" naizo-ignore>✓ Clarify Filled</button>
      </header>

      <details naizo="cardExpanded" open>
        <summary>Card Fields</summary>
        <div class="field-grid">
          <div class="field-cell">
            <label class="field-label">
              <span>Service Name</span>
              <input type="text" naizo="name" value="Untitled" placeholder="— Empty (not set) —" />
            </label>
            <label><input type="checkbox" naizo="clarified_name" /> <span>Clarified</span></label>
          </div>

          <div class="field-cell">
            <label class="field-label">
              <span>Lifecycle Status</span>
              <select naizo="status">
                <option value="">— Empty (not set) —</option>
                <option value="Active">Active</option>
                <option value="Planned">Planned</option>
                <option value="Deprecated">Deprecated</option>
              </select>
            </label>
            <label><input type="checkbox" naizo="clarified_status" /> <span>Clarified</span></label>
          </div>
        </div>
      </details>
    </article>
  </template>
</div>

<script>
  const TRACKED_KEYS = ['name', 'status'];
  const cardsListEl = document.getElementById('cards-list');

  function syncTriageState() {
    const cards = Naizo.getList('cards');
    cardsListEl.querySelectorAll(':scope > [naizo-item]').forEach((cardEl, idx) => {
      const card = cards[idx] || {};
      cardEl.querySelectorAll('.field-cell').forEach((cell) => {
        const ctrl = cell.querySelector('[naizo]:not([type="checkbox"])');
        const check = cell.querySelector('input[type="checkbox"][naizo^="clarified_"]');
        if (ctrl) {
          const key = ctrl.getAttribute('naizo');
          cell.dataset.filled = String(String(card[key] ?? '').trim() !== '');
        }
        if (check) {
          const cKey = check.getAttribute('naizo');
          cell.dataset.clarified = String(Boolean(card[cKey]));
        }
      });
    });
  }

  cardsListEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action="clarify-filled"]');
    if (!btn) return;
    const rows = Array.from(cardsListEl.querySelectorAll(':scope > [naizo-item]'));
    const idx = rows.indexOf(btn.closest('[naizo-item]'));
    if (idx < 0) return;
    const card = Naizo.getList('cards')[idx] || {};
    Naizo.batch(() => {
      const patch = {};
      for (const k of TRACKED_KEYS) {
        if (String(card[k] ?? '').trim() !== '') patch[`clarified_${k}`] = true;
      }
      Naizo.updateItem('cards', idx, patch);
    });
  });

  window.addEventListener('naizo:hydrate', syncTriageState);
  window.addEventListener('naizo:change', syncTriageState);
  window.Naizo?.ready(syncTriageState);
</script>
```

---

## 4. Accessible `<dialog naizo-ignore>` Modals & Backdrop Safety

Native HTML `<dialog>` modals pair cleanly with `naizo.js` when three rules are followed:

1. **Always add `naizo-ignore` (never `naizo-strip`) on `<dialog>`:** Scratch inputs inside `"Create Item"` modals are temporary form buffers, not standalone `db.fields` keys. `naizo-ignore` prevents `naizo.js` from binding scratch inputs while keeping the `<dialog>` element intact on `⬇ Save to PC` (`Naizo.downloadHTML()`).
2. **Use drag-safe backdrop dismissal (`pointerdown` + `click` target check):** Checking `e.target === dialogEl` on `'click'` alone accidentally closes the modal when a user drags to select text inside an `<input>` and releases the pointer over the backdrop.
3. **Close transient modals (`dialog.close()`) and clear scratch preview text on close** so an open `[open]` modal or stale JSON preview never bakes into exported HTML:

```html
<dialog id="create-card-dialog" naizo-ignore aria-labelledby="create-dialog-title">
  <article>
    <header><h2 id="create-dialog-title">New Item</h2></header>
    <form id="create-card-form" method="dialog">
      <label class="field-label">
        <span>Name</span>
        <input id="new-card-name" type="text" required placeholder="Item name..." />
      </label>
      <footer>
        <button type="button" data-close-dialog>Cancel</button>
        <button type="submit">Create Item</button>
      </footer>
    </form>
  </article>
</dialog>

<script>
  function wireDialogBackdrop(dialogEl) {
    let downOnBackdrop = false;
    dialogEl.addEventListener('pointerdown', (e) => {
      downOnBackdrop = e.target === dialogEl;
    });
    dialogEl.addEventListener('click', (e) => {
      if (downOnBackdrop && e.target === dialogEl) dialogEl.close();
      downOnBackdrop = false;
    });
    dialogEl.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => dialogEl.close());
    });
  }

  const createDialog = document.getElementById('create-card-dialog');
  wireDialogBackdrop(createDialog);

  document.getElementById('create-card-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const nameEl = document.getElementById('new-card-name');
    const name = nameEl.value.trim();
    if (!name) return;
    Naizo.addItem('cards', { id: 'card-' + Date.now(), name, status: '', cardExpanded: true });
    e.target.reset();
    createDialog.close();
  });
</script>
```

---

## 5. Status Pill & Toast Corner Clearance (`naizo-pill-corner`)

The Status Pill defaults to `bottom-right` (`16px` inset) and snaps to any of the 4 viewport corners on user drag (`naizodb_ui_<key>`):

- Add `padding-bottom: 5.5rem` (or `6rem`) on `body` so scrolling reaches the bottom of the last card cleanly.
- Anchor app toast notifications at `top-right` or `bottom-center` instead of `bottom: 1rem; right: 1rem`.
- If your layout places persistent action buttons or map attributions in `bottom-right`, set `naizo-pill-corner="bottom-left"` (or `"top-right"` / `"top-left"`) on `<body>` or `<html>`.

---

## 6. Pitfalls to Avoid & Why

- **Putting `naizo-strip` instead of `naizo-ignore` on reusable `<dialog>` modals:** `naizo-strip` deletes the `<dialog>` element permanently on `⬇ Save to PC` (`Naizo.downloadHTML()`), breaking modal triggers in the downloaded `.html` copy.
- **Setting `flex: 1` on `<textarea>` inside flex column labels:** Locks `flex-basis` and disables vertical drag-resizing; use `field-sizing: fixed; resize: vertical; min-height: 5.25rem` instead.
- **Setting `display: block` on `<select>` or binding raw boolean `true`/`false` values to `<select>`:** `display: block` breaks Chromium's internal `inline-flex` `<select>` caret alignment (use `width: 100%`), and HTML `<select>` values are always strings (`"true"` / `"false"` — use `<input type="checkbox">` for booleans).
- **Docking fixed toasts at `bottom: 1rem; right: 1rem`:** Overlaps the default `bottom-right` Status Pill; use `top-right`, `bottom-center`, or `naizo-pill-corner="bottom-left"`.
