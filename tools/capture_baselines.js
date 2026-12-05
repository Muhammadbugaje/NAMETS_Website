#!/usr/bin/env node
/**
 * tools/capture_baselines.js — Phase 1B §7.3 behavior baselines.
 *
 * Shoots every key public screen at 390px and 1440px, in light and dark,
 * into artifacts/baselines/. Later phases diff against these.
 *
 * Dark theme note: static/js/theme-init.js + static/css/noor.css implement a
 * data-theme dark mode, but NO template loads them (verified in Phase 1B), so
 * the site has no reachable dark mode today. We still capture both variants:
 *   - light  = as served (the real current behavior)
 *   - dark   = data-theme="dark" forced, to show the *intended* target
 * The gap is recorded in migration/PERF_BASELINES.md.
 *
 * Usage: node tools/capture_baselines.js [baseUrl]
 * Default baseUrl: http://127.0.0.1:8000
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.argv[2] || 'http://127.0.0.1:8000';
const OUT = path.join(__dirname, '..', 'artifacts', 'baselines');

const SCREENS = [
  ['home', '/'],
  ['courses', '/academics/'],
  ['events', '/events/'],
  ['announcements', '/communications/announcements/'],
  ['prayer-times', '/communications/prayer-times/'],
  ['office-directory', '/dashboard/offices/'],
  ['about', '/community/about/'],
  ['patrons', '/community/patrons/'],
  ['library', '/academics/library/'],
  ['results', '/academics/results/'],
  ['login', '/accounts/namets-exco/'],
];

const VIEWPORTS = [
  ['mobile', { width: 390, height: 844 }],
  ['desktop', { width: 1440, height: 900 }],
];

const THEMES = ['light', 'dark'];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const manifest = { base: BASE, capturedAt: new Date().toISOString(), shots: [] };

  for (const [vpName, viewport] of VIEWPORTS) {
    const ctx = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',   // deterministic frames
      colorScheme: 'light',
    });
    const page = await ctx.newPage();

    for (const [screenName, route] of SCREENS) {
      for (const theme of THEMES) {
        const url = BASE + route;
        let status = 0;
        try {
          const resp = await page.goto(url, {
            waitUntil: 'networkidle',
            timeout: 30000,
          });
          status = resp ? resp.status() : 0;
        } catch (e) {
          manifest.shots.push({
            screen: screenName, route, viewport: vpName, theme,
            status: 'ERROR', error: String(e).slice(0, 200),
          });
          continue;
        }

        if (theme === 'dark') {
          // noor.css is orphaned; force the attribute anyway so the baseline
          // records the intended target and the gap stays visible.
          await page.evaluate(() => {
            document.documentElement.setAttribute('data-theme', 'dark');
            document.documentElement.style.colorScheme = 'dark';
          });
          await page.waitForTimeout(150);
        }

        const file = `${screenName}--${vpName}--${theme}.png`;
        const full = path.join(OUT, file);
        // Don't fail the run on a 4xx/5xx — record it, still shoot it.
        await page.screenshot({ path: full, fullPage: true });

        const title = await page.title().catch(() => '');
        manifest.shots.push({
          screen: screenName, route, viewport: vpName, theme,
          status, file, bytes: fs.statSync(full).size, title,
        });
        process.stdout.write(`${status} ${file}\n`);
      }
    }
    await ctx.close();
  }

  await browser.close();
  fs.writeFileSync(
    path.join(OUT, 'manifest.json'),
    JSON.stringify(manifest, null, 2));

  const bad = manifest.shots.filter((s) => typeof s.status === 'number' && s.status >= 400);
  const errs = manifest.shots.filter((s) => s.status === 'ERROR');
  console.log(`\n${manifest.shots.length} shots -> ${OUT}`);
  console.log(`non-2xx: ${bad.length}, errors: ${errs.length}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
