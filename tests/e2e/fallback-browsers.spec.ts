import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { attachErrorMonitor, expect, test, waitForNaizoReady } from './helpers/harness';
import { buildSyncStudioHtml, parseDbFromHtml } from './helpers/html-db';

test.describe('E23 · Non-FSAA Fallback Browsers (Firefox, WebKit, and Chromium Brave-Default)', () => {
  test.beforeEach(async ({ page, browserName }) => {
    if (browserName === 'chromium') {
      // Simulate default Brave where window.showSaveFilePicker is disabled
      await page.addInitScript(() => {
        Reflect.deleteProperty(window, 'showSaveFilePicker');
      });
    }
  });

  test('persists via localStorage on HTTP Local Mode, supports Reset + Restore, downloads baked HTML on Ctrl+S while keeping Amber status, and copies JSON', async ({
    page,
    server,
  }) => {
    const errors = attachErrorMonitor(page);
    const html = buildSyncStudioHtml('e23-http-fallback');
    server.registerRoute('/e23-fallback.html', { body: html });

    await page.goto(server.url('/e23-fallback.html'));
    await waitForNaizoReady(page);

    await expect(page.locator('#__naizodb_host__ #status')).toHaveText(
      'Browser Cache · Not Linked',
    );
    await expect(page.locator('#__naizodb_host__ #reset')).toBeHidden();

    // Edit bound field -> survives reload via localStorage and reveals unlinked 6. Reset
    await page.locator('#owner-input').fill('Fallback Browser User');
    await page.waitForTimeout(220);

    await page.reload();
    await waitForNaizoReady(page);
    await expect(page.locator('#owner-input')).toHaveValue('Fallback Browser User');
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText(
      'Browser Cache · Not Linked',
    );
    await expect(page.locator('#__naizodb_host__ #reset')).toBeVisible();

    // Ctrl+S triggers portable HTML snapshot download without turning #dot Green (M19.1 4d)
    const downloadPromise = page.waitForEvent('download');
    await page.keyboard.press('Control+s');
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('e23-fallback.html');

    const downloadedPath = await download.path();
    expect(downloadedPath).not.toBeNull();
    const exportedHtml = readFileSync(downloadedPath!, 'utf8');
    expect(parseDbFromHtml(exportedHtml).fields.owner).toBe('Fallback Browser User');
    expect(exportedHtml).toContain('value="Fallback Browser User"');
    expect(exportedHtml).toContain('https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.min.js');
    expect(exportedHtml).not.toContain('__naizodb_host__');

    // Pill remains honestly Amber ('Browser Cache · Not Linked') with Link Disk visible + tooltip flash
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText(
      'Browser Cache · Not Linked',
    );
    await expect(page.locator('#__naizodb_host__ #action')).toBeVisible();
    await expect(page.locator('#__naizodb_host__ #pill-tooltip')).toContainText(
      '✓ Downloaded HTML Snapshot',
    );

    // Copy JSON button produces valid 2-space #naizodb JSON and flashes checkmark
    const copiedJson = await page.evaluate(() => window.Naizo.copyJSON());
    expect(JSON.parse(copiedJson)).toMatchObject({
      fields: { owner: 'Fallback Browser User' },
    });
    await page.locator('#__naizodb_host__ #copy').click();
    await expect(page.locator('#__naizodb_host__ #copy')).toHaveAttribute('data-tip', '✓ Copied');

    // Reset + Restore Backup flow in unlinked Local Mode (D56)
    await page.locator('#__naizodb_host__ #reset').click();
    await expect(page.locator('#__naizodb_host__ #reset-confirm')).toBeVisible();
    await page.locator('#__naizodb_host__ #reset-yes').click();
    await expect(page.locator('#owner-input')).toHaveValue('Kenji');
    await expect(page.locator('#__naizodb_host__ #restore')).toBeVisible();

    await page.locator('#__naizodb_host__ #restore').click();
    await expect(page.locator('#owner-input')).toHaveValue('Fallback Browser User');

    errors.assertClean();
  });

  test('boots and persists edits over file:// protocol with Ctrl+S snapshot download', async ({
    page,
  }) => {
    const errors = attachErrorMonitor(page);
    const tmpDir = mkdtempSync(join(tmpdir(), 'naizo-e23-file-'));
    try {
      copyFileSync(resolve(process.cwd(), 'dist/naizo.js'), join(tmpDir, 'naizo.js'));
      const fileHtml = buildSyncStudioHtml('e23-file-protocol').replace(
        '/dist/naizo.js',
        './naizo.js',
      );
      const localHtmlPath = join(tmpDir, 'local-studio.html');
      writeFileSync(localHtmlPath, fileHtml, 'utf8');

      await page.goto(pathToFileURL(localHtmlPath).href);
      await waitForNaizoReady(page);
      await expect(page.locator('#__naizodb_host__ #status')).toHaveText(
        'Browser Cache · Not Linked',
      );

      await page.locator('#project-input').fill('Edited Over File URL');
      await page.waitForTimeout(220);

      await page.reload();
      await waitForNaizoReady(page);
      await expect(page.locator('#project-input')).toHaveValue('Edited Over File URL');

      const downloadPromise = page.waitForEvent('download');
      await page.keyboard.press('Control+s');
      const download = await downloadPromise;
      const dlPath = await download.path();
      expect(dlPath).not.toBeNull();
      expect(parseDbFromHtml(readFileSync(dlPath!, 'utf8')).fields.project_name).toBe(
        'Edited Over File URL',
      );

      errors.assertClean();
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
