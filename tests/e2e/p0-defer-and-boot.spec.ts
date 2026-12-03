import { attachErrorMonitor, expect, test, waitForNaizoReady } from './helpers/harness';

test.describe('EC65 — <script defer> parser-order boot & zero-JS CSS :has() persisted tabs', () => {
  test('boots without ReferenceError when plain <script> runs before <script defer>, seeds {} #naizodb, and persists CSS :has() tabs', async ({
    page,
    server,
  }) => {
    const errors = attachErrorMonitor(page);

    await page.goto(server.url('/tests/e2e/fixtures/defer-tabs-and-tier2.html'));
    await waitForNaizoReady(page);

    // Confirm plain inline <script> ran during HTML parsing BEFORE deferred naizo.js executed
    await expect(page.locator('body')).toHaveAttribute('data-inline-parse-state', 'loading:false');

    // Zero uncaught ReferenceErrors or console warnings/errors
    errors.assertClean();

    // Option 1 ({}) #naizodb auto-seeded defaults from <body> controls
    const seededDb = await page.evaluate(() => window.Naizo.get());
    expect(seededDb).toMatchObject({
      fields: {
        active_tab: 'overview',
        service_name: 'api-gateway',
      },
    });

    // Initial CSS :has() tab visibility & Tier-2 custom UI synchronization (1x render on boot)
    await expect(page.locator('#panel-overview')).toBeVisible();
    await expect(page.locator('#panel-deploy')).toBeHidden();
    await expect(page.locator('#custom-sync-badge')).toHaveText('overview:api-gateway');
    await expect(page.locator('#custom-sync-count')).toHaveText('1');
    await expect(page.locator('#module-sync-badge')).toHaveText('mod:overview');
    await expect(page.locator('#module-sync-count')).toHaveText('1');

    // Click the Deploy radio tab label -> pure CSS :has() switches panel + #naizodb persists it
    await page.locator('#tab-deploy').click();
    await expect(page.locator('#panel-deploy')).toBeVisible();
    await expect(page.locator('#panel-overview')).toBeHidden();
    await expect(page.locator('#custom-sync-badge')).toHaveText('deploy:api-gateway');
    await expect(page.locator('#module-sync-badge')).toHaveText('mod:deploy');

    // Reload tab -> persisted radio tab & custom badges restore cleanly
    await page.reload();
    await waitForNaizoReady(page);
    await expect(page.locator('#panel-deploy')).toBeVisible();
    await expect(page.locator('#panel-overview')).toBeHidden();
    await expect(page.locator('#custom-sync-badge')).toHaveText('deploy:api-gateway');
    await expect(page.locator('#module-sync-badge')).toHaveText('mod:deploy');
    errors.assertClean();
  });

  test('switches zero-JS CSS :has() radio tabs inside a scriptless <iframe sandbox=""> previewer', async ({
    page,
    server,
  }) => {
    const errors = attachErrorMonitor(page);
    server.registerRoute('/__sandbox-host.html', {
      body: `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8" /><title>Sandboxed Preview Host</title></head>
  <body>
    <iframe
      id="sandboxed-preview"
      sandbox=""
      src="/tests/e2e/fixtures/defer-tabs-and-tier2.html"
      width="800"
      height="500"
    ></iframe>
  </body>
</html>`,
    });

    await page.goto(server.url('/__sandbox-host.html'));
    const frame = page.frameLocator('#sandboxed-preview');

    await expect(frame.locator('#panel-overview')).toBeVisible();
    await expect(frame.locator('#panel-deploy')).toBeHidden();

    // Even with all scripts blocked by sandbox="", pure CSS :has(:checked) switches tabs cleanly
    await frame.locator('#tab-deploy').click();
    await expect(frame.locator('#panel-deploy')).toBeVisible();
    await expect(frame.locator('#panel-overview')).toBeHidden();
    expect(errors.pageErrors).toEqual([]);
  });
});
