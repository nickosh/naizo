import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  attachErrorMonitor,
  expect,
  getPickerCalls,
  holdOpfsReads,
  holdOpfsWriteClose,
  installOpfsPicker,
  releaseOpfsReads,
  releaseOpfsWriteClose,
  SAVE_SHORTCUT,
  setPickerTargetFile,
  test,
  waitForHeldOpfsRead,
  waitForHeldOpfsWriteClose,
  waitForNaizoReady,
} from './helpers/harness';
import {
  buildIdlessChecklistHtml,
  buildStartupInvalidJsonHtml,
  buildSyncStudioHtml,
  outsideBlock,
} from './helpers/html-db';

const checklistFixtureRaw = readFileSync(resolve(process.cwd(), 'examples/checklist.html'), 'utf8');
const otherDocFixtureRaw = readFileSync(
  resolve(process.cwd(), 'tests/e2e/fixtures/other-doc.html'),
  'utf8',
);

test.describe('P0 — Critical Human <-> AI Sync & Data Safety E2E', () => {
  test('E01 · Link via shortcut, surgical outsideBlock byte identity, URL-decoded suggestedName, and no-op mtime skip', async ({
    page,
    server,
    agent,
  }) => {
    const errors = attachErrorMonitor(page);
    let downloadTriggered = false;
    page.on('download', () => {
      downloadTriggered = true;
    });

    await agent.seedFile('checklist.html', checklistFixtureRaw);
    await installOpfsPicker(page);

    await page.goto(server.url('/examples/checklist.html'));
    await waitForNaizoReady(page);

    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    await expect(page.locator('#__naizodb_host__ #dot')).toHaveClass(/saved/);
    await expect(page.locator('#__naizodb_host__ #unlink')).toBeVisible();
    await expect(page.locator('#__naizodb_host__ #action')).toBeHidden();
    expect(downloadTriggered).toBe(false);

    const pickerCalls = await getPickerCalls(page);
    expect(pickerCalls).toEqual([
      { suggestedName: 'checklist.html', pickedFileName: 'checklist.html' },
    ]);

    const afterLinkRaw = await agent.readRaw('checklist.html');
    expect(outsideBlock(afterLinkRaw)).toBe(outsideBlock(checklistFixtureRaw));
    expect(afterLinkRaw).not.toContain('__naizodb_host__');
    expect(afterLinkRaw).not.toContain('__naizodb_styles__');
    expect(afterLinkRaw).not.toContain('data-naizo-strip');
    expect((await agent.readDb('checklist.html')).fields.reviewer).toBe('Jordan');

    // No-op save skips createWritable() and preserves file.lastModified (EC59)
    const mtimeBeforeNoop = (await agent.stat('checklist.html')).lastModified;
    await page.waitForTimeout(25);
    const saveRes = await page.evaluate(() => window.Naizo.save());
    expect(saveRes).toBe(true);
    expect((await agent.stat('checklist.html')).lastModified).toBe(mtimeBeforeNoop);

    // URL-encoded path decodes suggestedName cleanly (EC60)
    server.registerRoute('/my%20sprint%20plan.html', { body: buildSyncStudioHtml('encoded-slug') });
    await agent.seedFile('my sprint plan.html', buildSyncStudioHtml('encoded-slug'));
    await page.goto(server.url('/my%20sprint%20plan.html'));
    await waitForNaizoReady(page);
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    expect(await getPickerCalls(page)).toEqual([
      { suggestedName: 'my sprint plan.html', pickedFileName: 'my sprint plan.html' },
    ]);

    errors.assertClean();
  });

  test('E02 · Human scalar & list CRUD reach disk with preserved numeric/boolean types and pass-through keys', async ({
    page,
    server,
    agent,
  }) => {
    const errors = attachErrorMonitor(page);
    const html = buildSyncStudioHtml('e02-studio');
    server.registerRoute('/e02.html', { body: html });
    await agent.seedFile('e02.html', html);
    await installOpfsPicker(page);

    await page.goto(server.url('/e02.html'));
    await waitForNaizoReady(page);
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    await page.locator('#owner-input').fill('Haruka');
    await page.locator('#budget-input').fill('2750');
    await page.locator('#approved-input').check();

    // Add item 4, fill its title, move item 1 down, delete item 3 ("Ship release")
    await page.locator('[naizo-add="tasks"]').click();
    const rows = page.locator('#tasks-list > [naizo-item]');
    await expect(rows).toHaveCount(4);
    await rows.nth(3).locator('input[naizo="title"]').fill('Run E2E suite');
    await rows.nth(0).hover();
    await rows.nth(0).locator('[naizo-move="down"]').click();
    await rows.nth(2).hover();
    await rows.nth(2).locator('[naizo-remove]').click();
    await expect(rows).toHaveCount(3);

    await expect
      .poll(async () => {
        const db = await agent.readDb('e02.html');
        return {
          owner: db.fields.owner,
          budget: db.fields.budget,
          approved: db.fields.approved,
          tasks: db.lists.tasks,
        };
      })
      .toEqual({
        owner: 'Haruka',
        budget: 2750,
        approved: true,
        tasks: [
          { id: 'task-2', title: 'Wire OPFS sync', done: false, estimate: 5 },
          { id: 'task-1', title: 'Draft architecture', done: false, estimate: 3 },
          { done: false, title: 'Run E2E suite' },
        ],
      });

    errors.assertClean();
  });

  test('E03 · Live ~2s AI disk edits preserve mid-word focus/caret across scalar fields and length-changing lists without ping-pong mtime writes', async ({
    page,
    server,
    agent,
  }) => {
    const errors = attachErrorMonitor(page);
    const html = buildSyncStudioHtml('e03-studio');
    server.registerRoute('/e03.html', { body: html });
    await agent.seedFile('e03.html', html);
    await installOpfsPicker(page);

    await page.goto(server.url('/e03.html'));
    await waitForNaizoReady(page);
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    // Part A: Scalar mid-word caret preservation + zero ping-pong mtime
    const projectInput = page.locator('#project-input');
    await projectInput.focus();
    await projectInput.evaluate((el: HTMLInputElement) => {
      el.setSelectionRange(4, 4);
    });

    await agent.patchDb('e03.html', (db) => {
      db.fields.owner = 'Agent Updated Owner';
      db.custom.agentStamp = 'v2';
    });
    const agentMtime1 = (await agent.stat('e03.html')).lastModified;

    await expect(page.locator('#owner-input')).toHaveValue('Agent Updated Owner', {
      timeout: 5_000,
    });
    expect(await page.evaluate(() => window.Naizo.get('agentStamp'))).toBe('v2');

    const scalarFocusCheck = await page.evaluate(() => {
      const el = document.getElementById('project-input') as HTMLInputElement;
      return {
        isActive: document.activeElement === el,
        value: el.value,
        selectionStart: el.selectionStart,
        selectionEnd: el.selectionEnd,
      };
    });
    expect(scalarFocusCheck).toEqual({
      isActive: true,
      value: 'Apollo Launch',
      selectionStart: 4,
      selectionEnd: 4,
    });

    await page.waitForTimeout(2_300);
    expect((await agent.stat('e03.html')).lastModified).toBe(agentMtime1);

    // 4-space reformatted + key-reordered agent write also preserves mtime with zero false conflict
    await agent.patchDbReformatted('e03.html', (db) => {
      db.fields.notes = 'Reformatted 4-space update';
    });
    const agentMtime2 = (await agent.stat('e03.html')).lastModified;
    await expect(page.locator('#notes-input')).toHaveValue('Reformatted 4-space update', {
      timeout: 5_000,
    });
    await page.waitForTimeout(2_300);
    expect((await agent.stat('e03.html')).lastModified).toBe(agentMtime2);

    // Part B: Length-changing [naizo-item] list reconciliation preserves active input node & caret
    const firstRowInput = page
      .locator('#tasks-list > [naizo-item]')
      .first()
      .locator('input[naizo="title"]');
    await firstRowInput.focus();
    await firstRowInput.evaluate((el: HTMLInputElement) => {
      (el as HTMLInputElement & { __rowSentinel?: string }).__rowSentinel = 'keep-alive';
      el.setSelectionRange(5, 5);
    });

    await agent.patchDb('e03.html', (db) => {
      const tasks = db.lists.tasks ?? [];
      if (tasks[1]) tasks[1].title = 'Wire OPFS sync (AI refined)';
      tasks.push({ id: 'task-4', title: 'Agent appended row', done: false, estimate: 8 });
    });

    await expect(page.locator('#tasks-list > [naizo-item]')).toHaveCount(4, { timeout: 5_000 });
    await expect(
      page.locator('#tasks-list > [naizo-item]').nth(1).locator('input[naizo="title"]'),
    ).toHaveValue('Wire OPFS sync (AI refined)');

    const listFocusCheck = await firstRowInput.evaluate((el: HTMLInputElement) => ({
      isActive: document.activeElement === el,
      sentinel: (el as HTMLInputElement & { __rowSentinel?: string }).__rowSentinel ?? null,
      value: el.value,
      selectionStart: el.selectionStart,
      selectionEnd: el.selectionEnd,
    }));
    expect(listFocusCheck).toEqual({
      isActive: true,
      sentinel: 'keep-alive',
      value: 'Draft architecture',
      selectionStart: 5,
      selectionEnd: 5,
    });

    errors.assertClean();
  });

  test('E04 & E06 · Concurrent Human + AI 3-way merges across top-level keys, id-keyed lists (Path A), and id-less checklists (Path B)', async ({
    page,
    server,
    agent,
  }) => {
    const errors = attachErrorMonitor(page);
    const html = buildSyncStudioHtml('e04-e06-studio');
    server.registerRoute('/e04.html', { body: html });
    await agent.seedFile('e04.html', html);
    await installOpfsPicker(page);

    await page.goto(server.url('/e04.html'));
    await waitForNaizoReady(page);
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    // 1. Cross-key concurrent edit (fields.owner + lists.tasks)
    await holdOpfsReads(page);
    await page.locator('#owner-input').fill('Concurrent Human');
    await waitForHeldOpfsRead(page);
    await agent.patchDb('e04.html', (db) => {
      db.fields.notes = 'Concurrent Agent Note';
    });
    await releaseOpfsReads(page);

    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    await expect(page.locator('#notes-input')).toHaveValue('Concurrent Agent Note');
    await expect(page.locator('#__naizodb_host__ #restore')).toBeHidden();
    expect((await agent.readDb('e04.html')).fields).toMatchObject({
      owner: 'Concurrent Human',
      notes: 'Concurrent Agent Note',
    });

    // 2. Same list, different items / properties — Path A (unique primitive item.id, EC58)
    await holdOpfsReads(page);
    await page.locator('#tasks-list > [naizo-item]').nth(0).locator('input[naizo="done"]').check();
    await waitForHeldOpfsRead(page);
    await agent.patchDb('e04.html', (db) => {
      const tasks = db.lists.tasks ?? [];
      if (tasks[1]) tasks[1].title = 'AI edited item 2';
      tasks.push({ id: 'task-4', title: 'AI appended item 4', done: false, estimate: 1 });
    });
    await releaseOpfsReads(page);

    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    await expect(page.locator('#__naizodb_host__ #restore')).toBeHidden();
    await expect(page.locator('#tasks-list > [naizo-item]')).toHaveCount(4);
    expect((await agent.readDb('e04.html')).lists.tasks).toEqual([
      { id: 'task-1', title: 'Draft architecture', done: true, estimate: 3 },
      { id: 'task-2', title: 'AI edited item 2', done: false, estimate: 5 },
      { id: 'task-3', title: 'Ship release', done: true, estimate: 2 },
      { id: 'task-4', title: 'AI appended item 4', done: false, estimate: 1 },
    ]);

    // 3. Same list, different items — Path B (id-less checklist aligned prefix + append, EC58)
    const idlessHtml = buildIdlessChecklistHtml();
    server.registerRoute('/e06-idless.html', { body: idlessHtml });
    await agent.seedFile('e06-idless.html', idlessHtml);

    await page.goto(server.url('/e06-idless.html'));
    await waitForNaizoReady(page);
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    await holdOpfsReads(page);
    await page.locator('#steps-list > [naizo-item]').nth(0).locator('input[naizo="done"]').check();
    await waitForHeldOpfsRead(page);
    await agent.patchDb('e06-idless.html', (db) => {
      db.lists.steps?.push({ done: false, label: 'Agent appended checklist row' });
    });
    await releaseOpfsReads(page);

    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    await expect(page.locator('#__naizodb_host__ #restore')).toBeHidden();
    expect((await agent.readDb('e06-idless.html')).lists.steps).toEqual([
      { done: true, label: 'Verify schema' },
      { done: false, label: 'Run unit suite' },
      { done: false, label: 'Tag release' },
      { done: false, label: 'Agent appended checklist row' },
    ]);

    errors.assertClean();
  });

  test('E05 · Same-key collision lets disk win, backs up browser draft, and 1-click Restore writes back to DOM & disk', async ({
    page,
    server,
    agent,
  }) => {
    const errors = attachErrorMonitor(page);
    const html = buildSyncStudioHtml('e05-studio');
    server.registerRoute('/e05.html', { body: html });
    await agent.seedFile('e05.html', html);
    await installOpfsPicker(page);

    await page.goto(server.url('/e05.html'));
    await waitForNaizoReady(page);
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    await holdOpfsReads(page);
    await page.locator('#notes-input').fill('Human conflicting draft');
    await page.locator('#notes-input').blur();
    await waitForHeldOpfsRead(page);
    await agent.patchDb('e05.html', (db) => {
      db.fields.notes = 'Agent winning note';
    });
    await releaseOpfsReads(page);

    await expect(page.locator('#__naizodb_host__ #status')).toHaveText(
      'External Disk Edit · Conflict Backed Up',
    );
    await expect(page.locator('#__naizodb_host__ #dot')).toHaveClass(/conflict/);
    await expect(page.locator('#__naizodb_host__ #restore')).toBeVisible();
    await expect(page.locator('#notes-input')).toHaveValue('Agent winning note');
    expect((await agent.readDb('e05.html')).fields.notes).toBe('Agent winning note');

    // Listen for symmetric naizo:change { scope: 'restore', source: 'api' } (M19.1)
    await page.evaluate(() => {
      (window as Window & { __restoreScopes?: string[] }).__restoreScopes = [];
      window.addEventListener('naizo:change', (e: Event) => {
        const detail = (e as CustomEvent<{ scope?: string }>).detail;
        (window as Window & { __restoreScopes?: string[] }).__restoreScopes?.push(
          String(detail?.scope ?? ''),
        );
      });
    });

    await page.locator('#__naizodb_host__ #restore').click();
    await expect(page.locator('#notes-input')).toHaveValue('Human conflicting draft');
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    await expect(page.locator('#__naizodb_host__ #restore')).toBeHidden();
    expect((await agent.readDb('e05.html')).fields.notes).toBe('Human conflicting draft');

    const restoreHasBackup = await page.evaluate(() =>
      Object.keys(localStorage).some((k) => k.startsWith('naizodb_backup_')),
    );
    expect(restoreHasBackup).toBe(false);
    expect(
      await page.evaluate(
        () => (window as Window & { __restoreScopes?: string[] }).__restoreScopes ?? [],
      ),
    ).toContain('restore');

    errors.assertClean();
  });

  test('E07 & E08 · Reopen after closed-tab agent edits, pagehide flush inside debounce, and typing during slow boot handle lookup', async ({
    context,
    server,
    agent,
  }) => {
    await installOpfsPicker(context);
    let servedHtml = buildSyncStudioHtml('e07-e08-studio');
    server.registerRoute('/e07.html', (_req, res) => {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(servedHtml);
    });
    await agent.seedFile('e07.html', servedHtml);

    // 1. Synced close -> agent edits different key -> reopen
    const p1 = await context.newPage();
    const err1 = attachErrorMonitor(p1);
    await p1.goto(server.url('/e07.html'));
    await waitForNaizoReady(p1);
    await p1.keyboard.press(SAVE_SHORTCUT);
    await expect(p1.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    await p1.locator('#owner-input').fill('Human A');
    await expect.poll(async () => (await agent.readDb('e07.html')).fields.owner).toBe('Human A');
    servedHtml = await agent.readRaw('e07.html');
    await p1.close();
    err1.assertClean();

    await agent.patchDb('e07.html', (db) => {
      db.fields.notes = 'Offline Agent B';
    });
    servedHtml = await agent.readRaw('e07.html');

    const p2 = await context.newPage();
    await p2.goto(server.url('/e07.html'));
    await waitForNaizoReady(p2);
    await expect(p2.locator('#owner-input')).toHaveValue('Human A');
    await expect(p2.locator('#notes-input')).toHaveValue('Offline Agent B');
    await expect(p2.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    // 2. Immediate tab close inside debounce -> pagehide flush preserves edit + merges with offline agent edit
    await p2.locator('#project-input').fill('Closed Inside Debounce');
    await p2.close();

    await agent.patchDb('e07.html', (db) => {
      db.fields.budget = 9999;
    });
    servedHtml = await agent.readRaw('e07.html');

    const p3 = await context.newPage();
    await p3.goto(server.url('/e07.html'));
    await waitForNaizoReady(p3);
    await expect(p3.locator('#project-input')).toHaveValue('Closed Inside Debounce');
    await expect(p3.locator('#budget-input')).toHaveValue('9999');
    await p3.keyboard.press(SAVE_SHORTCUT);
    await expect
      .poll(async () => (await agent.readDb('e07.html')).fields)
      .toMatchObject({
        project_name: 'Closed Inside Debounce',
        budget: 9999,
      });
    servedHtml = await agent.readRaw('e07.html');
    await p3.close();

    // 3. Typing immediately during boot while queryPermission is delayed 300ms (EC34)
    const p4 = await context.newPage();
    await installOpfsPicker(p4, { delayBootQueryPermMs: 300 });
    await p4.goto(server.url('/e07.html'));
    await waitForNaizoReady(p4);
    await p4.locator('#owner-input').fill('Typed During Boot');
    await expect(p4.locator('#__naizodb_host__ #status')).toHaveText(
      'Browser Cache · Pending Sync',
      { timeout: 5_000 },
    );
    await expect(p4.locator('#owner-input')).toHaveValue('Typed During Boot');
    await p4.keyboard.press(SAVE_SHORTCUT);
    await expect(p4.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    await expect
      .poll(async () => (await agent.readDb('e07.html')).fields.owner)
      .toBe('Typed During Boot');
    await p4.close();
  });

  test('E09 · Write-in-flight single-flight coalescing merges concurrent user and agent edits cleanly', async ({
    page,
    server,
    agent,
  }) => {
    const errors = attachErrorMonitor(page);
    const html = buildSyncStudioHtml('e09-studio');
    server.registerRoute('/e09.html', { body: html });
    await agent.seedFile('e09.html', html);
    await installOpfsPicker(page);

    await page.goto(server.url('/e09.html'));
    await waitForNaizoReady(page);
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    // Hold write #1 at writable.close() so writeInFlightPromise is active
    await holdOpfsWriteClose(page);
    await page.locator('#project-input').fill('Write 1 Project');
    await waitForHeldOpfsWriteClose(page);

    // While write #1 is mid-flight, user edits owner (queuing write #2 via writeQueued = true).
    // Hold write #2's getFile() so agent can also write notes right after write #1 closes!
    await holdOpfsReads(page);
    await page.locator('#owner-input').fill('Write 2 Owner');
    await page.waitForTimeout(200);

    // Complete write #1 -> write #2 starts and pauses at getFile()
    await releaseOpfsWriteClose(page);
    await waitForHeldOpfsRead(page);

    // External agent writes budget = 4500 before write #2 reads disk
    await agent.patchDb('e09.html', (db) => {
      db.fields.budget = 4500;
    });
    await releaseOpfsReads(page);

    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    await expect
      .poll(async () => (await agent.readDb('e09.html')).fields)
      .toMatchObject({
        project_name: 'Write 1 Project',
        owner: 'Write 2 Owner',
        budget: 4500,
      });

    // Update served HTML to match disk and reload -> snapshot hash matches disk (zero false conflict)
    const syncedRaw = await agent.readRaw('e09.html');
    server.registerRoute('/e09.html', { body: syncedRaw });
    await page.reload();
    await waitForNaizoReady(page);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    await expect(page.locator('#__naizodb_host__ #restore')).toBeHidden();

    errors.assertClean();
  });

  test('E10 · Rename-friendly wrong-file link guard, sibling-copy unprompted link, pre-link backup cleanup, and EC28 missing-block cancel', async ({
    page,
    server,
    agent,
  }) => {
    await agent.seedFile('checklist.html', checklistFixtureRaw);
    await agent.seedFile('other-doc.html', otherDocFixtureRaw);
    await agent.seedFile('checklist-renamed-copy.html', checklistFixtureRaw);
    await agent.seedFile(
      'plain-no-db.html',
      '<!doctype html><html><head></head><body>Plain</body></html>',
    );
    await installOpfsPicker(page);

    await page.goto(server.url('/examples/checklist.html'));
    await waitForNaizoReady(page);

    // Create a pre-link Reset backup to verify EC64 preservation on Cancel vs cleanup on Confirm
    await page.locator('input[naizo="reviewer"]').fill('Scratch Reviewer');
    await page.waitForTimeout(200);
    await page.locator('#__naizodb_host__ #reset').click();
    await page.locator('#__naizodb_host__ #reset-yes').click();
    await expect(page.locator('#__naizodb_host__ #restore')).toBeVisible();

    // 1. Wrong file + Cancel -> aborts before IDB, keeps page unlinked & pre-link backup intact, leaves other-doc untouched
    await setPickerTargetFile(page, 'other-doc.html');
    const [wrongFileDialog] = await Promise.all([
      page.waitForEvent('dialog'),
      page.keyboard.press(SAVE_SHORTCUT),
    ]);
    expect(wrongFileDialog.message()).toContain('different Naizo document');
    await wrongFileDialog.dismiss();
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText(
      'Browser Cache · Not Linked',
    );
    await expect(page.locator('#__naizodb_host__ #action')).toBeVisible();
    await expect(page.locator('#__naizodb_host__ #restore')).toBeVisible();
    expect((await agent.readDb('other-doc.html')).fields.budget_owner).toBe('Finance Ops');

    // 2. Missing #naizodb file + Cancel (EC28 / M19.1 4c) -> Link Disk stays visible
    await setPickerTargetFile(page, 'plain-no-db.html');
    const [missingDbDialog] = await Promise.all([
      page.waitForEvent('dialog'),
      page.keyboard.press(SAVE_SHORTCUT),
    ]);
    expect(missingDbDialog.message()).toContain('does not contain <script id="naizodb">');
    await missingDbDialog.dismiss();
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText(
      'Target file lacks #naizodb',
    );
    await expect(page.locator('#__naizodb_host__ #action')).toBeVisible();

    // 3. Renamed copy of the same app -> links with ZERO confirmation prompts and clears stale pre-link Reset backup (EC64)
    await setPickerTargetFile(page, 'checklist-renamed-copy.html');
    let unexpectedDialog = false;
    const unexpectedHandler = (dialog: { dismiss: () => Promise<void> }) => {
      unexpectedDialog = true;
      void dialog.dismiss();
    };
    page.on('dialog', unexpectedHandler);
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    await expect(page.locator('#__naizodb_host__ #restore')).toBeHidden();
    expect(unexpectedDialog).toBe(false);
    page.off('dialog', unexpectedHandler);

    // 4. Unlink, then Wrong file + Confirm -> overwrites cleanly WITHOUT cross-merging budget_owner
    await page.locator('#__naizodb_host__ #unlink').click();
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText(
      'Browser Cache · Not Linked',
    );
    await setPickerTargetFile(page, 'other-doc.html');
    const [confirmOverwriteDialog] = await Promise.all([
      page.waitForEvent('dialog'),
      page.keyboard.press(SAVE_SHORTCUT),
    ]);
    await confirmOverwriteDialog.accept();
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    const overwrittenDb = await agent.readDb('other-doc.html');
    expect(overwrittenDb.fields.reviewer).toBe('Jordan');
    expect(overwrittenDb.fields.budget_owner).toBeUndefined();
  });

  test('E11 · Live & startup malformed #naizodb JSON pause writes, preserve browser edits, auto-recover when fixed, and support 1-click Repair JSON', async ({
    page,
    server,
    agent,
  }) => {
    const html = buildSyncStudioHtml('e11-studio');
    server.registerRoute('/e11.html', { body: html });
    await agent.seedFile('e11.html', html);
    await installOpfsPicker(page);

    await page.goto(server.url('/e11.html'));
    await waitForNaizoReady(page);
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    // 1. Agent writes malformed #naizodb JSON to linked file
    const brokenHtml = html.replace(/"stage": "alpha"/, '"stage": "alpha", BROKEN_JSON_HERE');
    await agent.writeRaw('e11.html', brokenHtml);

    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Invalid #naizodb JSON', {
      timeout: 5_000,
    });
    await expect(page.locator('#__naizodb_host__ #dot')).toHaveClass(/error/);
    await expect(page.locator('#__naizodb_host__ #restore')).toBeVisible();

    // User types while disk JSON is broken -> cached in localStorage, disk stays untouched (paused)
    await page.locator('#owner-input').fill('Typed During Broken Disk');
    await page.waitForTimeout(500);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Invalid #naizodb JSON');
    expect(await agent.readRaw('e11.html')).toContain('BROKEN_JSON_HERE');

    // Agent fixes JSON on disk -> auto-recovers and 3-way merges user's browser edit + agent's valid update!
    await agent.writeRaw('e11.html', html);
    await agent.patchDb('e11.html', (db) => {
      db.fields.notes = 'Fixed by Agent';
    });

    await expect(page.locator('#notes-input')).toHaveValue('Fixed by Agent', { timeout: 5_000 });
    await expect(page.locator('#owner-input')).toHaveValue('Typed During Broken Disk');
    // Trigger browser save to flush merged state back to disk
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    expect((await agent.readDb('e11.html')).fields).toMatchObject({
      owner: 'Typed During Broken Disk',
      notes: 'Fixed by Agent',
    });

    // 2. Startup invalid JSON -> 4. Repair JSON -> 1st-click Link Disk overwrites broken disk file (M19.1 / EC62)
    const startupBroken = buildStartupInvalidJsonHtml();
    server.registerRoute('/e11-startup-broken.html', { body: startupBroken });
    await agent.seedFile('e11-startup-broken.html', startupBroken);
    await setPickerTargetFile(page, null);

    await page.goto(server.url('/e11-startup-broken.html'));
    await waitForNaizoReady(page);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Invalid #naizodb JSON');
    await expect(page.locator('#__naizodb_host__ #restore')).toBeVisible();

    await page.locator('#__naizodb_host__ #restore').click();
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText(
      'Browser Cache · Not Linked',
    );
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');
    expect((await agent.readDb('e11-startup-broken.html')).fields.title).toBe('Default Title');
  });

  test('E12 · External <body> markup edits on disk survive surgical browser #naizodb writes and render on reload', async ({
    page,
    server,
    agent,
  }) => {
    const errors = attachErrorMonitor(page);
    let currentDiskHtml = checklistFixtureRaw;
    server.registerRoute('/e12-checklist.html', (_req, res) => {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(currentDiskHtml);
    });
    await agent.seedFile('e12-checklist.html', currentDiskHtml);
    await installOpfsPicker(page);

    await page.goto(server.url('/e12-checklist.html'));
    await waitForNaizoReady(page);
    await page.keyboard.press(SAVE_SHORTCUT);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Synced to Disk');

    // Agent inserts a new banner into <body> without modifying #naizodb
    const withBanner = (await agent.readRaw('e12-checklist.html')).replace(
      '</body>',
      '  <aside id="agent-added-banner">AI Added Section</aside>\n  </body>',
    );
    await agent.writeRaw('e12-checklist.html', withBanner);

    // User edits a bound field in the browser -> surgical write preserves #agent-added-banner on disk
    await page.locator('input[naizo="reviewer"]').fill('Sora');
    await expect
      .poll(async () => (await agent.readDb('e12-checklist.html')).fields.reviewer)
      .toBe('Sora');

    currentDiskHtml = await agent.readRaw('e12-checklist.html');
    expect(currentDiskHtml).toContain('<aside id="agent-added-banner">AI Added Section</aside>');
    await expect(page.locator('#agent-added-banner')).toHaveCount(0);

    await page.reload();
    await waitForNaizoReady(page);
    await expect(page.locator('#agent-added-banner')).toHaveText('AI Added Section');
    await expect(page.locator('input[naizo="reviewer"]')).toHaveValue('Sora');

    errors.assertClean();
  });
});
