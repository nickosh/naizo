import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import {
  attachErrorMonitor,
  expect,
  getOpfsGetFileCount,
  getPickerCalls,
  installOpfsPicker,
  SAVE_SHORTCUT,
  setPermSimState,
  test,
  waitForNaizoReady,
} from './helpers/harness';
import {
  buildBomCrlfHtmlBytes,
  buildLargeListHtml,
  buildSyncStudioHtml,
  outsideBlock,
} from './helpers/html-db';

const thirdPartyFixtureRaw = readFileSync(
  resolve(process.cwd(), 'tests/e2e/fixtures/third-party-dom.html'),
  'utf8',
);

test.describe('P1 — Lifecycle, Multi-Tab, Encoding, Performance, Shadow Pill, & #net E2E', () => {
  test('E15 · @perm-sim Resume Disk Sync Wave Pulse after reload and persistent-profile restart, plus denied fallback', async ({
    context,
    server,
    agent,
  }) => {
    const html = buildSyncStudioHtml('e15-perm-studio');
    server.registerRoute('/e15.html', { body: html });
    await agent.seedFile('e15.html', html);

    // 1. Link in initial page
    const p1 = await context.newPage();
    await installOpfsPicker(p1, { permSim: true, initialPerm: 'granted' });
    await p1.goto(server.url('/e15.html'));
    await waitForNaizoReady(p1);
    await p1.keyboard.press(SAVE_SHORTCUT);
    await expect(p1.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    await p1.close();

    // 2. Reopen in context with queryPermission = 'prompt' and requestPermission = 'denied'
    const p2 = await context.newPage();
    await installOpfsPicker(p2, {
      permSim: true,
      initialPerm: 'prompt',
      requestPermResult: 'denied',
    });
    await p2.goto(server.url('/e15.html'));
    await waitForNaizoReady(p2);

    await expect(p2.locator('#__naizodb_host__ #status')).toHaveText('Resume Disk Sync');
    await expect(p2.locator('#__naizodb_host__ #dot')).toHaveClass(/needs-permission/);
    await expect(p2.locator('#__naizodb_host__ #action')).toBeVisible();

    // Typing while permission is 'prompt' keeps 'Resume Disk Sync' without false 'Saving...' (M19.1 4a)
    await p2.locator('#owner-input').fill('Prompt Human Edit');
    await p2.waitForTimeout(300);
    await expect(p2.locator('#__naizodb_host__ #status')).toHaveText('Resume Disk Sync');

    // Denied permission keeps edits safely in localStorage while staying on 'Resume Disk Sync'
    await p2.locator('#__naizodb_host__ #action').click();
    await expect(p2.locator('#__naizodb_host__ #status')).toHaveText('Resume Disk Sync');

    // Agent concurrently edits another field on disk, then user grants permission
    await agent.patchDb('e15.html', (db) => {
      db.fields.notes = 'Agent Edit During Prompt';
    });
    await setPermSimState(p2, { requestPermResult: 'granted' });
    await p2.locator('#__naizodb_host__ #action').click();

    await expect(p2.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    await expect(p2.locator('#notes-input')).toHaveValue('Agent Edit During Prompt');
    expect((await agent.readDb('e15.html')).fields).toMatchObject({
      owner: 'Prompt Human Edit',
      notes: 'Agent Edit During Prompt',
    });
    await p2.close();

    // 3. Real persistent browser profile relaunch on the exact same server port (S3)
    const tmpProfileDir = mkdtempSync(join(tmpdir(), 'naizo-e15-profile-'));
    try {
      const pCtx1 = await chromium.launchPersistentContext(tmpProfileDir, { headless: true });
      try {
        const pageA = pCtx1.pages()[0] ?? (await pCtx1.newPage());
        await installOpfsPicker(pageA, { permSim: true, initialPerm: 'granted' });
        await pageA.goto(server.url('/tests/e2e/fixtures/agent.html'));
        await pageA.evaluate(
          async ({ fileContent }) => {
            const root = await navigator.storage.getDirectory();
            const fh = await root.getFileHandle('e15.html', { create: true });
            const w = await fh.createWritable();
            await w.write(fileContent);
            await w.close();
          },
          { fileContent: html },
        );
        await pageA.goto(server.url('/e15.html'));
        await waitForNaizoReady(pageA);
        await pageA.keyboard.press(SAVE_SHORTCUT);
        await expect(pageA.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
      } finally {
        await pCtx1.close();
      }

      const pCtx2 = await chromium.launchPersistentContext(tmpProfileDir, { headless: true });
      try {
        await installOpfsPicker(pCtx2, {
          permSim: true,
          initialPerm: 'prompt',
          requestPermResult: 'granted',
        });
        const pageB = await pCtx2.newPage();
        await pageB.goto(server.url('/e15.html'));
        await waitForNaizoReady(pageB);
        await expect(pageB.locator('#__naizodb_host__ #status')).toHaveText('Resume Disk Sync');
        await pageB.locator('#project-input').fill('After Browser Restart');
        await pageB.locator('#__naizodb_host__ #action').click();
        await expect(pageB.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
      } finally {
        await pCtx2.close();
      }
    } finally {
      rmSync(tmpProfileDir, { recursive: true, force: true });
    }
  });

  test('E16 · Background hidden tab flushes pending edits, pauses 2s polling while hidden, and syncs within 1s on focus/visible', async ({
    page,
    server,
    agent,
  }) => {
    const errors = attachErrorMonitor(page);
    const html = buildSyncStudioHtml('e16-hidden-tab');
    server.registerRoute('/e16.html', { body: html });
    await agent.seedFile('e16.html', html);
    await installOpfsPicker(page);

    await page.goto(server.url('/e16.html'));
    await waitForNaizoReady(page);
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    // Type edit and immediately switch visibilityState to 'hidden' -> pending edit flushes to disk
    await page.locator('#owner-input').fill('Flushed On Hide');
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        value: 'hidden',
        configurable: true,
      });
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await expect
      .poll(async () => (await agent.readDb('e16.html')).fields.owner)
      .toBe('Flushed On Hide');

    // Count getFile calls while hidden for 2.4s (greater than 2s watch interval)
    const countAfterFlush = await getOpfsGetFileCount(page);
    await agent.patchDb('e16.html', (db) => {
      db.fields.notes = 'Agent Edit While Hidden';
    });
    await page.waitForTimeout(2_400);
    expect(await getOpfsGetFileCount(page)).toBe(countAfterFlush);

    // Becoming visible syncs within < 1s
    const startMs = Date.now();
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        value: 'visible',
        configurable: true,
      });
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('focus'));
    });
    await expect(page.locator('#notes-input')).toHaveValue('Agent Edit While Hidden', {
      timeout: 1_000,
    });
    expect(Date.now() - startMs).toBeLessThan(1_000);

    errors.assertClean();
  });

  test('E17 · Two tabs on the same linked file converge without write loops and propagate cross-tab Naizo.reset()', async ({
    context,
    server,
    agent,
  }) => {
    await installOpfsPicker(context);
    const html = buildSyncStudioHtml('e17-two-tabs');
    server.registerRoute('/e17.html', { body: html });
    await agent.seedFile('e17.html', html);

    const tab1 = await context.newPage();
    const tab2 = await context.newPage();
    await tab1.goto(server.url('/e17.html'));
    await tab2.goto(server.url('/e17.html'));
    await waitForNaizoReady(tab1);
    await waitForNaizoReady(tab2);

    await tab1.keyboard.press(SAVE_SHORTCUT);
    await tab2.keyboard.press(SAVE_SHORTCUT);
    await expect(tab1.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    await expect(tab2.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    // Different keys edited in each tab -> converge on both tabs & disk without endless write loop
    await tab1.locator('#owner-input').fill('Tab 1 Owner');
    await tab2.locator('#notes-input').fill('Tab 2 Notes');

    await expect(tab2.locator('#owner-input')).toHaveValue('Tab 1 Owner');
    await expect(tab1.locator('#notes-input')).toHaveValue('Tab 2 Notes');
    await expect
      .poll(async () => (await agent.readDb('e17.html')).fields)
      .toMatchObject({
        owner: 'Tab 1 Owner',
        notes: 'Tab 2 Notes',
      });

    // Ensure disk writes settle and do not loop endlessly
    await tab1.keyboard.press(SAVE_SHORTCUT);
    await tab2.keyboard.press(SAVE_SHORTCUT);
    await tab1.waitForTimeout(500);
    const settledMtime = (await agent.stat('e17.html')).lastModified;
    await tab1.waitForTimeout(2_300);
    expect((await agent.stat('e17.html')).lastModified).toBe(settledMtime);

    await tab1.close();
    await tab2.close();

    // Cross-tab Naizo.reset() (e.newValue === null) re-hydrates sibling unlinked tab (M19.1 4e)
    const resetHtml = buildSyncStudioHtml('e17-unlinked-reset');
    server.registerRoute('/e17-reset.html', { body: resetHtml });
    const uTab1 = await context.newPage();
    const uTab2 = await context.newPage();
    await uTab1.goto(server.url('/e17-reset.html'));
    await uTab2.goto(server.url('/e17-reset.html'));
    await waitForNaizoReady(uTab1);
    await waitForNaizoReady(uTab2);

    await uTab1.locator('#owner-input').fill('Temporary Scratch');
    await expect(uTab2.locator('#owner-input')).toHaveValue('Temporary Scratch');

    await uTab1.evaluate(() => window.Naizo.reset());
    await expect(uTab1.locator('#owner-input')).toHaveValue('Kenji');
    await expect(uTab2.locator('#owner-input')).toHaveValue('Kenji');

    await uTab1.close();
    await uTab2.close();
  });

  test('E18 · Unlink clears IndexedDB handle, stops disk writes, and reloads unlinked with cached edits', async ({
    page,
    server,
    agent,
  }) => {
    const errors = attachErrorMonitor(page);
    const html = buildSyncStudioHtml('e18-unlink');
    server.registerRoute('/e18.html', { body: html });
    await agent.seedFile('e18.html', html);
    await installOpfsPicker(page);

    await page.goto(server.url('/e18.html'));
    await waitForNaizoReady(page);
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    await page.locator('#__naizodb_host__ #unlink').click();
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText(
      'Browser Cache · Not Linked',
    );
    await expect(page.locator('#__naizodb_host__ #action')).toBeVisible();
    await expect(page.locator('#__naizodb_host__ #unlink')).toBeHidden();

    // Verify handle was deleted from IndexedDB NaizoDB_Handles
    const remainingHandles = await page.evaluate(
      () =>
        new Promise<number>((resolveCount, rejectCount) => {
          const req = indexedDB.open('NaizoDB_Handles', 1);
          req.onsuccess = () => {
            const db = req.result;
            const storeNames = Array.from(db.objectStoreNames);
            if (storeNames.length === 0) {
              db.close();
              resolveCount(0);
              return;
            }
            const tx = db.transaction(storeNames[0]!, 'readonly');
            const countReq = tx.objectStore(storeNames[0]!).count();
            countReq.onsuccess = () => {
              db.close();
              resolveCount(countReq.result);
            };
            countReq.onerror = () => rejectCount(countReq.error);
          };
          req.onerror = () => rejectCount(req.error);
        }),
    );
    expect(remainingHandles).toBe(0);

    await page.locator('#owner-input').fill('Unlinked Browser Edit');
    await page.waitForTimeout(500);
    expect((await agent.readDb('e18.html')).fields.owner).toBe('Kenji');

    await page.reload();
    await waitForNaizoReady(page);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText(
      'Browser Cache · Not Linked',
    );
    await expect(page.locator('#owner-input')).toHaveValue('Unlinked Browser Edit');
    await expect(page.locator('#__naizodb_host__ #reset')).toBeVisible();

    errors.assertClean();
  });

  test('E19 · UTF-8 BOM, CRLF, comment traps, </script>, <!--, --!>, $1/$&, Emoji, and Japanese round-trip cleanly', async ({
    page,
    server,
    agent,
  }) => {
    const errors = attachErrorMonitor(page);
    let currentBytes = buildBomCrlfHtmlBytes();
    const originalDecoded = new TextDecoder('utf-8', { ignoreBOM: true }).decode(currentBytes);

    server.registerRoute('/e19-bom.html', (_req, res) => {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(currentBytes);
    });
    await agent.seedFile('e19-bom.html', currentBytes);
    await installOpfsPicker(page);

    await page.goto(server.url('/e19-bom.html'));
    await waitForNaizoReady(page);
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    const trickySnippet = '</script><!-- trap --!><script>alert(1)</script> $1 $& $$ 🚀 内蔵・内臓';
    const trickyNotes = 'Line 1: 100$ ($1)\nLine 2: </script> & <!-- ok -->\nLine 3: ないぞう ✨';

    await page.locator('#snippet-input').fill(trickySnippet);
    await page.locator('#notes-input').fill(trickyNotes);

    await expect
      .poll(async () => (await agent.readDb('e19-bom.html')).fields)
      .toEqual({
        snippet: trickySnippet,
        notes: trickyNotes,
      });

    const savedBytes = await agent.readBytes('e19-bom.html');
    expect(savedBytes.slice(0, 3)).toEqual([0xef, 0xbb, 0xbf]);

    const savedRawText = await agent.readRaw('e19-bom.html');
    expect(outsideBlock(savedRawText)).toBe(outsideBlock(originalDecoded));
    expect(savedRawText).toContain('\r\n');
    expect(savedRawText).toContain('\\u003c/script>');

    currentBytes = Buffer.from(savedBytes);
    await page.reload();
    await waitForNaizoReady(page);

    await expect(page.locator('#after-db-sentinel')).toHaveText('Structure Intact');
    await expect(page.locator('#snippet-input')).toHaveValue(trickySnippet);
    await expect(page.locator('#notes-input')).toHaveValue(trickyNotes);

    errors.assertClean();
  });

  test('E20 · Third-party runtime DOM mutations do not leak into linked disk file', async ({
    page,
    server,
    agent,
  }) => {
    const errors = attachErrorMonitor(page);
    await agent.seedFile('third-party-dom.html', thirdPartyFixtureRaw);
    await installOpfsPicker(page);

    await page.goto(server.url('/tests/e2e/fixtures/third-party-dom.html'));
    await waitForNaizoReady(page);
    await expect(page.locator('#third-party-widget')).toBeVisible();
    await expect(page.locator('#runtime-injected-css')).toBeAttached();

    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    await page.locator('#doc-title').fill('Updated Without DOM Pollution');
    await expect
      .poll(async () => (await agent.readDb('third-party-dom.html')).fields.title)
      .toBe('Updated Without DOM Pollution');

    const diskRaw = await agent.readRaw('third-party-dom.html');
    expect(outsideBlock(diskRaw)).toBe(outsideBlock(thirdPartyFixtureRaw));
    expect(diskRaw).not.toContain('<div id="third-party-widget"');
    expect(diskRaw).not.toContain('<style id="runtime-injected-css"');

    errors.assertClean();
  });

  test('E22 · Storage scoping isolates different file:// folders and distinct naizo-id documents on the same HTTP path', async ({
    page,
    server,
  }) => {
    const errors = attachErrorMonitor(page);

    // 1. file:// two folders with identical filename and no naizo-id
    const tmpRoot = mkdtempSync(join(tmpdir(), 'naizo-e22-scoping-'));
    try {
      const dirA = join(tmpRoot, 'folder-a');
      const dirB = join(tmpRoot, 'folder-b');
      const distNaizoPath = resolve(process.cwd(), 'dist/naizo.js');
      const unscopedHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <script id="naizodb" type="application/json">{}</script>
    <script src="./naizo.js" defer></script>
  </head>
  <body>
    <label>Name <input id="scoped-name" type="text" naizo="name" value="Initial" /></label>
  </body>
</html>`;

      const { mkdirSync } = await import('node:fs');
      mkdirSync(dirA, { recursive: true });
      mkdirSync(dirB, { recursive: true });
      copyFileSync(distNaizoPath, join(dirA, 'naizo.js'));
      copyFileSync(distNaizoPath, join(dirB, 'naizo.js'));
      writeFileSync(join(dirA, 'doc.html'), unscopedHtml, 'utf8');
      writeFileSync(join(dirB, 'doc.html'), unscopedHtml, 'utf8');

      await page.goto(pathToFileURL(join(dirA, 'doc.html')).href);
      await waitForNaizoReady(page);
      await page.locator('#scoped-name').fill('Folder A Value');
      await page.waitForTimeout(220);

      await page.goto(pathToFileURL(join(dirB, 'doc.html')).href);
      await waitForNaizoReady(page);
      await expect(page.locator('#scoped-name')).toHaveValue('Initial');
    } finally {
      rmSync(tmpRoot, { recursive: true, force: true });
    }

    // 2. http://127.0.0.1 identical path /same-path.html with distinct naizo-id attributes
    let activeScope = 'scope-alpha';
    server.registerRoute('/same-path.html', (_req, res) => {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(buildSyncStudioHtml(activeScope));
    });

    await page.goto(server.url('/same-path.html'));
    await waitForNaizoReady(page);
    await page.locator('#owner-input').fill('Alpha Isolated Owner');
    await page.waitForTimeout(220);

    activeScope = 'scope-beta';
    await page.goto(server.url('/same-path.html'));
    await waitForNaizoReady(page);
    await expect(page.locator('#owner-input')).toHaveValue('Kenji');

    activeScope = 'scope-alpha';
    await page.goto(server.url('/same-path.html'));
    await waitForNaizoReady(page);
    await expect(page.locator('#owner-input')).toHaveValue('Alpha Isolated Owner');

    errors.assertClean();
  });

  test('E24 · 500-row large document meets input (< 50ms), disk write (< 500ms), and external list reconciliation (< 150ms) budgets', async ({
    page,
    server,
    agent,
  }) => {
    const errors = attachErrorMonitor(page);
    const largeHtml = buildLargeListHtml(500);
    server.registerRoute('/e24-large.html', { body: largeHtml });
    await agent.seedFile('e24-large.html', largeHtml);
    await installOpfsPicker(page);

    await page.goto(server.url('/e24-large.html'));
    await waitForNaizoReady(page);
    await expect(page.locator('#large-list > [naizo-item]')).toHaveCount(500);

    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    // 1. Measure synchronous input handler latency on row #250
    const inputLatencyMs = await page.evaluate(() => {
      const targetInput = document
        .querySelectorAll('#large-list > [naizo-item]')[249]
        ?.querySelector('input[naizo="title"]') as HTMLInputElement | null;
      if (!targetInput) throw new Error('Missing row 250 input');
      const t0 = performance.now();
      targetInput.value = 'Updated Row #250 Fast';
      targetInput.dispatchEvent(new Event('input', { bubbles: true }));
      return performance.now() - t0;
    });
    expect(inputLatencyMs).toBeLessThan(50);

    // 2. Measure full OPFS save() latency across 500 rows
    const saveLatencyMs = await page.evaluate(async () => {
      const t0 = performance.now();
      await window.Naizo.save();
      return performance.now() - t0;
    });
    expect(saveLatencyMs).toBeLessThan(500);

    // 3. Measure external 500 -> 501 row reconciliation duration on main thread
    await page.evaluate(() => {
      const win = window as Window & { __lastReconcileBlockingMs?: number };
      win.__lastReconcileBlockingMs = -1;
      const obs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration > (win.__lastReconcileBlockingMs ?? 0)) {
            win.__lastReconcileBlockingMs = entry.duration;
          }
        }
      });
      try {
        obs.observe({ entryTypes: ['longtask'] });
      } catch {
        // Ignore if longtask unsupported
      }
      window.addEventListener(
        'naizo:hydrate',
        () => {
          if ((win.__lastReconcileBlockingMs ?? -1) < 0) {
            win.__lastReconcileBlockingMs = 0;
          }
        },
        { once: true },
      );
    });

    await agent.patchDb('e24-large.html', (db) => {
      const tasks = db.lists.tasks ?? [];
      if (tasks[10]) tasks[10].title = 'Agent Updated #11';
      tasks.push({ id: 'row-501', title: 'Agent Row #501', done: false, estimate: 5 });
    });

    const syncT0 = Date.now();
    await page.evaluate(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await expect(page.locator('#large-list > [naizo-item]')).toHaveCount(501);
    const focusSyncRoundTripMs = Date.now() - syncT0;
    expect(focusSyncRoundTripMs).toBeLessThan(150);

    console.info(
      `[E24 Baseline] 500-row input=${inputLatencyMs.toFixed(2)}ms, save=${saveLatencyMs.toFixed(2)}ms, externalFocusReconcile=${focusSyncRoundTripMs}ms`,
    );

    errors.assertClean();
  });

  test('Shadow DOM Status Pill: .pill-anchor non-blocking hit-testing, D63 stationary #dot non-link, FLIP 4-corner snap drag, and naizo-no-pill + Naizo.link()', async ({
    page,
    server,
    agent,
  }) => {
    const errors = attachErrorMonitor(page);
    await page.setViewportSize({ width: 1024, height: 720 });

    const pillTestHtml = `<!doctype html>
<html lang="en" naizo-id="pill-ux-fixture">
  <head>
    <meta charset="UTF-8" />
    <script id="naizodb" type="application/json">{}</script>
    <script src="/dist/naizo.js" defer></script>
  </head>
  <body naizo-pill-corner="bottom-left">
    <button
      id="adjacent-host-btn"
      type="button"
      naizo-ignore
      style="position: fixed; bottom: 18px; left: 130px; z-index: 10; padding: 6px 10px"
      onclick="this.dataset.clicked = String(Number(this.dataset.clicked || '0') + 1)"
    >
      Host Action
    </button>
    <label>Title <input id="pill-title" type="text" naizo="title" value="Initial" /></label>
  </body>
</html>`;

    server.registerRoute('/pill-ux.html', { body: pillTestHtml });
    await agent.seedFile('pill-ux.html', pillTestHtml);
    await installOpfsPicker(page);

    await page.goto(server.url('/pill-ux.html'));
    await waitForNaizoReady(page);

    // 1. Initial corner honors naizo-pill-corner="bottom-left"
    const anchor = page.locator('#__naizodb_host__ #pill-anchor');
    await expect(anchor).toHaveAttribute('data-corner', 'bottom-left');

    // 2. Host button sitting inside .pill-anchor's old 250px span receives real mouse clicks (EC52)
    await page.locator('#adjacent-host-btn').click();
    await expect(page.locator('#adjacent-host-btn')).toHaveAttribute('data-clicked', '1');

    // 3. Stationary click on #dot does NOT invoke showSaveFilePicker (D63)
    await page.locator('#__naizodb_host__ #dot').click();
    expect(await getPickerCalls(page)).toEqual([]);

    // 4. Real mouse drag (> 5px) from bottom-left to top-left snaps via FLIP and persists in naizodb_ui_<key>
    const dotBox = await page.locator('#__naizodb_host__ #dot').boundingBox();
    expect(dotBox).not.toBeNull();
    const startX = dotBox!.x + dotBox!.width / 2;
    const startY = dotBox!.y + dotBox!.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 18, startY - 30, { steps: 4 });
    await page.mouse.move(48, 42, { steps: 8 });
    await page.mouse.up();

    await expect(anchor).toHaveAttribute('data-corner', 'top-left');
    await page.waitForTimeout(300);
    const snappedBox = await page.locator('#__naizodb_host__ #pill').boundingBox();
    expect(snappedBox).not.toBeNull();
    expect(snappedBox!.x).toBeLessThan(60);
    expect(snappedBox!.y).toBeLessThan(60);

    // Tooltip flips below .pill in top-* corners
    await page.locator('#__naizodb_host__ #copy').hover();
    const tipBox = await page.locator('#__naizodb_host__ #pill-tooltip').boundingBox();
    expect(tipBox).not.toBeNull();
    expect(tipBox!.y).toBeGreaterThan(snappedBox!.y + snappedBox!.height - 2);

    // Saved corner survives reload
    await page.reload();
    await waitForNaizoReady(page);
    await expect(page.locator('#__naizodb_host__ #pill-anchor')).toHaveAttribute(
      'data-corner',
      'top-left',
    );

    // 5. Headless naizo-no-pill mode + custom Naizo.link() button (M12.1 / EC53)
    const noPillHtml = `<!doctype html>
<html lang="en" naizo-id="no-pill-fixture" naizo-no-pill>
  <head>
    <meta charset="UTF-8" />
    <script id="naizodb" type="application/json">{}</script>
    <script src="/dist/naizo.js" defer></script>
  </head>
  <body>
    <label>Note <input id="headless-note" type="text" naizo="note" value="Headless" /></label>
    <button
      id="custom-link-btn"
      type="button"
      naizo-ignore
      onclick="window.Naizo.link().then((ok) => { this.dataset.linked = String(ok); })"
    >
      Link Disk
    </button>
  </body>
</html>`;

    server.registerRoute('/no-pill.html', { body: noPillHtml });
    await agent.seedFile('no-pill.html', noPillHtml);
    await page.goto(server.url('/no-pill.html'));
    await waitForNaizoReady(page);

    await expect(page.locator('#__naizodb_host__')).toHaveCount(0);
    await expect(page.locator('#__naizodb_styles__')).toHaveCount(1);

    await page.locator('#headless-note').fill('Saved Headlessly');
    await page.locator('#custom-link-btn').click();
    await expect(page.locator('#custom-link-btn')).toHaveAttribute('data-linked', 'true');
    expect((await agent.readDb('no-pill.html')).fields.note).toBe('Saved Headlessly');

    errors.assertClean();
  });

  test('Declarative Mini-API Client (naizo-get / naizo-post): #net red error latch, click-to-clear, and into="db" backup', async ({
    page,
    server,
  }) => {
    server.registerRoute('/__api/items', {
      contentType: 'application/json; charset=utf-8',
      body: JSON.stringify([{ id: 'r1', title: 'Remote Task 1' }]),
    });
    server.registerRoute('/__api/fail', {
      status: 500,
      contentType: 'application/json; charset=utf-8',
      body: JSON.stringify({ error: 'Server failure' }),
    });
    server.registerRoute('/__api/preset-db', {
      contentType: 'application/json; charset=utf-8',
      body: JSON.stringify({
        _meta: {},
        fields: { headline: 'Remote Preset Headline' },
        lists: { remote_items: [{ id: 'p1', title: 'Preset Item' }] },
        custom: {},
      }),
    });

    const apiHtml = `<!doctype html>
<html lang="en" naizo-id="mini-api-e2e">
  <head>
    <meta charset="UTF-8" />
    <script id="naizodb" type="application/json">
      {
        "_meta": {},
        "fields": { "headline": "Local Original Headline" },
        "lists": { "remote_items": [] },
        "custom": {}
      }
    </script>
    <script src="/dist/naizo.js" defer></script>
  </head>
  <body>
    <label>Headline <input id="headline-input" type="text" naizo="headline" value="" /></label>
    <button id="btn-fetch-ok" type="button" naizo-get="/__api/items" naizo-into="list:remote_items">Fetch Items</button>
    <button id="btn-fetch-fail" type="button" naizo-get="/__api/fail" naizo-into="field:headline">Fetch Fail</button>
    <button id="btn-fetch-db" type="button" naizo-get="/__api/preset-db">Load Preset DB</button>
    <ul id="remote-list" naizo-list="remote_items">
      <template naizo-template>
        <li naizo-item><label><input type="text" naizo="title" value="" /></label></li>
      </template>
    </ul>
  </body>
</html>`;

    server.registerRoute('/mini-api.html', { body: apiHtml });
    await page.goto(server.url('/mini-api.html'));
    await waitForNaizoReady(page);

    const netGlobe = page.locator('#__naizodb_host__ #net');
    await expect(netGlobe).toBeVisible();
    await expect(netGlobe).toHaveClass(/idle/);

    // Failing request latches #net red
    await page.locator('#btn-fetch-fail').click();
    await expect(netGlobe).toHaveClass(/error/);

    // Subsequent 200 OK request hydrates list while keeping red #net error latched until user clears it
    await page.locator('#btn-fetch-ok').click();
    await expect(page.locator('#remote-list > [naizo-item]')).toHaveCount(1);
    await expect(netGlobe).toHaveClass(/error/);

    // Clicking #net clears the latched error back to idle
    await netGlobe.click();
    await expect(netGlobe).toHaveClass(/idle/);

    // Declarative naizo-get into="db" backs up previous non-empty store and reveals 5. Restore Backup (EC59)
    await page.locator('#btn-fetch-db').click();
    await expect(page.locator('#headline-input')).toHaveValue('Remote Preset Headline');
    await expect(page.locator('#__naizodb_host__ #restore')).toBeVisible();

    await page.locator('#__naizodb_host__ #restore').click();
    await expect(page.locator('#headline-input')).toHaveValue('Local Original Headline');
  });
});
