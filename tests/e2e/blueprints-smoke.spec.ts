import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { BrowserContext } from '@playwright/test';
import { attachErrorMonitor, expect, test, waitForNaizoReady } from './helpers/harness';

const minifiedNaizoBundle = readFileSync(resolve(process.cwd(), 'dist/naizo.min.js'), 'utf8');

const MOCK_BASECOAT_CSS = `
:root {
  --background: #faf8f5;
  --foreground: #1c1917;
  --muted-foreground: #57534e;
  --border: #e5e0d8;
  --accent: #f3efe8;
  --primary: #1c1917;
  --primary-foreground: #faf8f5;
  --ring: #a8432b;
  --radius-md: 6px;
  --radius-sm: 4px;
}
.select, .input {
  height: 36px;
  padding: 4px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  box-sizing: border-box;
}
`;

const MOCK_FORECAST_JSON = JSON.stringify({
  hourly: {
    time: Array.from({ length: 24 }, (_, h) => `2026-10-20T${String(h).padStart(2, '0')}:00`),
    temperature_2m: Array.from({ length: 24 }, (_, h) => 8 + h * 0.3),
    precipitation_probability: Array.from({ length: 24 }, () => 10),
    weather_code: Array.from({ length: 24 }, () => 1),
    wind_speed_10m: Array.from({ length: 24 }, () => 9),
  },
});

const MOCK_SUNRISE_JSON = JSON.stringify({
  status: 'OK',
  results: {
    sunrise: '05:52:00 AM',
    sunset: '05:08:00 PM',
  },
});

async function installOfflineBlueprintRoutes(context: BrowserContext): Promise<void> {
  await context.route(/^https:\/\//, async (route) => {
    const url = route.request().url();
    if (url.includes('naizo.min.js') || url.includes('naizo.js')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript; charset=utf-8',
        body: minifiedNaizoBundle,
      });
      return;
    }
    if (url.includes('basecoat')) {
      await route.fulfill({
        status: 200,
        contentType: 'text/css; charset=utf-8',
        body: MOCK_BASECOAT_CSS,
      });
      return;
    }
    if (url.endsWith('.css')) {
      await route.fulfill({ status: 200, contentType: 'text/css; charset=utf-8', body: '' });
      return;
    }
    if (url.includes('api.open-meteo.com/v1/forecast')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json; charset=utf-8',
        body: MOCK_FORECAST_JSON,
      });
      return;
    }
    if (url.includes('api.sunrise-sunset.org')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json; charset=utf-8',
        body: MOCK_SUNRISE_JSON,
      });
      return;
    }
    if (url.endsWith('.js')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript; charset=utf-8',
        body: '',
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json; charset=utf-8',
      body: '{}',
    });
  });
}

test.describe('Blueprints & Project Site — Real-Chromium Console, CSS Layout, & Online -> Local Round-Trip', () => {
  test('boots site/index.html and all 5 examples/*.html blueprints with zero console/page errors, hidden boot Reset, and crisp single-line <select> / .kpi-card layout', async ({
    context,
    page,
    server,
  }) => {
    await installOfflineBlueprintRoutes(context);
    await page.setViewportSize({ width: 1280, height: 860 });

    const blueprints = [
      '/site/index.html',
      '/examples/starter.html',
      '/examples/checklist.html',
      '/examples/notes.html',
      '/examples/inventory.html',
      '/examples/weather.html',
    ];

    for (const bpPath of blueprints) {
      const monitor = attachErrorMonitor(page);
      await page.goto(server.url(bpPath));
      await waitForNaizoReady(page);

      // Clean "theme": "system" boot never dirties store or reveals #reset (EC48)
      await expect(
        page.locator('#__naizodb_host__ #reset'),
        `Expected #reset hidden on clean boot for ${bpPath}`,
      ).toBeHidden();

      // Verify single-line <select> heights across visible selects (EC61)
      const selectMetrics = await page.evaluate(() => {
        const selects = Array.from(document.querySelectorAll('select'));
        return selects
          .filter((s) => s.offsetParent !== null)
          .map((s) => {
            const rect = s.getBoundingClientRect();
            const cs = getComputedStyle(s);
            return {
              name: s.getAttribute('naizo') || s.id || s.className,
              height: rect.height,
              display: cs.display,
              appearance: cs.appearance,
            };
          });
      });

      for (const m of selectMetrics) {
        expect(
          m.height,
          `Expected single-line <select> (${m.name}) in ${bpPath}`,
        ).toBeGreaterThanOrEqual(22);
        expect(
          m.height,
          `Expected non-wrapped <select> (${m.name}) in ${bpPath}`,
        ).toBeLessThanOrEqual(54);
        if (bpPath === '/site/index.html') {
          expect(m.display).not.toBe('block');
        }
      }

      if (bpPath === '/examples/inventory.html') {
        const invChecks = await page.evaluate(() => {
          const selectAppearances = Array.from(document.querySelectorAll('select.select')).map(
            (el) => getComputedStyle(el).appearance,
          );
          const kpiJustify = Array.from(document.querySelectorAll('.kpi-card')).map(
            (el) => getComputedStyle(el).justifyContent,
          );
          return { selectAppearances, kpiJustify };
        });
        expect(invChecks.selectAppearances.length).toBeGreaterThan(0);
        for (const app of invChecks.selectAppearances) {
          expect(app).toBe('none');
        }
        expect(invChecks.kpiJustify.length).toBeGreaterThan(0);
        for (const jc of invChecks.kpiJustify) {
          expect(jc).toBe('space-between');
        }
      }

      expect(monitor.pageErrors, `Unexpected pageerror on ${bpPath}`).toEqual([]);
      expect(monitor.consoleErrors, `Unexpected console.error on ${bpPath}`).toEqual([]);
      expect(monitor.consoleWarnings, `Unexpected console.warn on ${bpPath}`).toEqual([]);
    }
  });

  test('Online Mode site/index.html ⬇ Save to PC strips hosted analytics & naizo-mode="online" and reopens standalone in Local Mode over file://', async ({
    context,
    page,
    server,
  }) => {
    await installOfflineBlueprintRoutes(context);
    const errors = attachErrorMonitor(page);

    const onlineSiteHtml = readFileSync(resolve(process.cwd(), 'site/index.html'), 'utf8').replace(
      '<html lang="en"',
      '<html lang="en" naizo-mode="online"',
    );
    server.registerRoute('/site/online-site.html', { body: onlineSiteHtml });

    await page.goto(server.url('/site/online-site.html'));
    await waitForNaizoReady(page);
    await expect(page.locator('#__naizodb_host__ #status')).toHaveText('Saved in Browser');

    // Mutate playground owner and add a task via + Add Item
    const initialTaskCount = await page.locator('[naizo-list="tasks"] > [naizo-item]').count();
    await page.locator('input[naizo="owner"]').fill('Portable Web Visitor');
    await page.locator('[naizo-add="tasks"]').click();
    await expect(page.locator('[naizo-list="tasks"] > [naizo-item]')).toHaveCount(
      initialTaskCount + 1,
    );
    const taskCountBeforeExport = initialTaskCount + 1;

    // Click Slot 2 (⬇ Save to PC) in Status Pill
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#__naizodb_host__ #action').click();
    const download = await downloadPromise;

    const tmpDir = mkdtempSync(join(tmpdir(), 'naizo-online-roundtrip-'));
    try {
      const savedHtmlPath = join(tmpDir, 'naizo-portable-site.html');
      await download.saveAs(savedHtmlPath);
      const savedContent = readFileSync(savedHtmlPath, 'utf8');

      // Hosted-only Cloudflare analytics (naizo-strip), runtime pill, and naizo-mode="online" stripped
      expect(savedContent).not.toContain('static.cloudflareinsights.com/beacon.min.js');
      expect(savedContent).not.toContain('__naizodb_host__');
      expect(savedContent).not.toContain('naizo-mode="online"');
      expect(savedContent).toContain(
        'https://cdn.jsdelivr.net/npm/naizojs@latest/dist/naizo.min.js',
      );

      // Open the downloaded HTML directly over file:// -> boots in Local Mode with exact web state!
      await page.goto(pathToFileURL(savedHtmlPath).href);
      await waitForNaizoReady(page);

      await expect(page.locator('#__naizodb_host__ #status')).toHaveText(
        'Browser Cache · Not Linked',
      );
      await expect(page.locator('#__naizodb_host__ #action')).toBeVisible();
      await expect(page.locator('input[naizo="owner"]')).toHaveValue('Portable Web Visitor');
      await expect(page.locator('[naizo-list="tasks"] > [naizo-item]')).toHaveCount(
        taskCountBeforeExport,
      );

      errors.assertClean();
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
