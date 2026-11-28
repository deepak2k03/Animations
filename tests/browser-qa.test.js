import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { discoverAnimations } from '../tools/build.mjs';

async function launchBrowser() {
  const attempts = [
    { channel: 'chrome', headless: true },
    { executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true },
    { channel: 'msedge', headless: true },
    { headless: true }
  ];
  let lastError = null;
  for (const opts of attempts) {
    try {
      return await chromium.launch(opts);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

describe('Real-browser motion-graphics & layout-shift QA', () => {
  let browser;
  const animations = discoverAnimations(path.resolve(import.meta.dirname, '..'));

  before(async () => {
    browser = await launchBrowser();
  });

  after(async () => {
    await browser?.close();
  });

  it('verifies offline execution, 60fps RAF interpolation, zero layout shift, themes, and responsive layout across built animations', async () => {
    assert.ok(animations.length >= 1, 'Expected at least 1 built animation under animations/');

    for (const animDir of animations) {
      const indexUrl = pathToFileURL(path.join(animDir, 'index.html')).href;
      const page = await browser.newPage({ viewport: { width: 1366, height: 820 } });
      const consoleErrors = [];
      const pageErrors = [];
      const externalRequests = [];

      page.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      page.on('pageerror', (err) => pageErrors.push(String(err)));
      page.on('request', (req) => {
        const u = req.url();
        if (!u.startsWith('file://') && !u.startsWith('data:')) externalRequests.push(u);
      });

      try {
        await page.goto(indexUrl, { waitUntil: 'load' });
        await page.waitForTimeout(100);

        // Verify no debug drawers or extra header buttons exist
        const chromeCheck = await page.evaluate(() => ({
          debugDrawers: document.querySelectorAll('.dsa-debug-drawer').length,
          headerActions: document.querySelectorAll('.dsa-header-actions button').length,
          hasStage: Boolean(document.querySelector('.dsa-stage-card') && document.querySelector('.dsa-stage-canvas')),
          hasCodeGlider: Boolean(document.querySelector('.dsa-code-glider'))
        }));
        assert.equal(chromeCheck.debugDrawers, 0);
        assert.equal(chromeCheck.headerActions, 1);
        assert.equal(chromeCheck.hasStage, true);
        assert.equal(chromeCheck.hasCodeGlider, true);

        // Capture real mid-tween RAF samples synchronously on step transitions
        async function clickForwardAndSample() {
          await page.evaluate(() => {
            window.__qaSamples = [];
            const t0 = performance.now();
            function sample() {
              const bracket = document.querySelector('.dsa-range-bracket')?.getBoundingClientRect();
              const glider = document.querySelector('.dsa-code-glider')?.getBoundingClientRect();
              const low = document.querySelector('.dsa-gliding-pointer[data-pointer="low"]')?.getBoundingClientRect();
              const meter = document.querySelector('.bs-meter-fill')?.getBoundingClientRect();
              window.__qaSamples.push({
                t: performance.now() - t0,
                bracketLeft: bracket ? bracket.left : null,
                bracketRight: bracket ? bracket.right : null,
                gliderTop: glider ? glider.top : null,
                lowLeft: low ? low.left : null,
                meterLeft: meter ? meter.left : null
              });
              if (performance.now() - t0 < 640) requestAnimationFrame(sample);
            }
            requestAnimationFrame(sample);
            document.querySelectorAll('.dsa-transport-buttons button')[3].click();
          });
          await page.waitForTimeout(680);
          return page.evaluate(() => window.__qaSamples);
        }

        // Step 1 -> 2: code glider glides continuously across intermediate RAF frames when line changes
        const samples12 = await clickForwardAndSample();
        const gliderStart = samples12[0]?.gliderTop;
        const gliderEnd = samples12[samples12.length - 1]?.gliderTop;
        if (typeof gliderStart === 'number' && typeof gliderEnd === 'number' && Math.abs(gliderEnd - gliderStart) > 4) {
          const distinctGliderTops = new Set(samples12.map((s) => Math.round(s.gliderTop * 2)));
          assert.ok(distinctGliderTops.size >= 5, `Expected smooth multi-frame glider motion, got ${distinctGliderTops.size} distinct frames`);
        }

        // Verify continuous RAF motion whenever a range bracket shrinks, expands, or slides across steps
        let sawAnimatedBracket = false;
        const stepCountText = await page.locator('.dsa-transport .dsa-step-counter').textContent();
        const maxProbeSteps = Math.min(4, Number((stepCountText || '').split('/')[1]?.trim() || 1) - 2);
        for (let k = 0; k < maxProbeSteps; k += 1) {
          const samples = await clickForwardAndSample();
          const lStart = samples[0]?.bracketLeft;
          const lEnd = samples[samples.length - 1]?.bracketLeft;
          const rStart = samples[0]?.bracketRight;
          const rEnd = samples[samples.length - 1]?.bracketRight;
          const leftMoved = typeof lStart === 'number' && typeof lEnd === 'number' && Math.abs(lEnd - lStart) > 10;
          const rightMoved = typeof rStart === 'number' && typeof rEnd === 'number' && Math.abs(rEnd - rStart) > 10;
          if (leftMoved || rightMoved) {
            sawAnimatedBracket = true;
            if (leftMoved) {
              const distinctLeft = new Set(samples.map((s) => Math.round(s.bracketLeft)));
              assert.ok(distinctLeft.size >= 5, `Expected smooth multi-frame left bracket motion, got ${distinctLeft.size} distinct frames`);
            }
            if (rightMoved) {
              const distinctRight = new Set(samples.map((s) => Math.round(s.bracketRight)));
              assert.ok(distinctRight.size >= 5, `Expected smooth multi-frame right bracket motion, got ${distinctRight.size} distinct frames`);
            }
            if (leftMoved && !rightMoved) {
              const rightEdges = samples.map((s) => s.bracketRight).filter((v) => typeof v === 'number');
              const rightDrift = Math.max(...rightEdges) - Math.min(...rightEdges);
              assert.ok(rightDrift <= 1.5, `Expected right bracket bound to stay locked during left shrink, drifted ${rightDrift}px`);
            } else if (rightMoved && !leftMoved) {
              const leftEdges = samples.map((s) => s.bracketLeft).filter((v) => typeof v === 'number');
              const leftDrift = Math.max(...leftEdges) - Math.min(...leftEdges);
              assert.ok(leftDrift <= 1.5, `Expected left bracket bound to stay locked during right expand, drifted ${leftDrift}px`);
            }
            break;
          }
        }
        if (await page.locator('.dsa-range-bracket').count()) {
          assert.equal(sawAnimatedBracket, true, 'Expected range bracket to animate smoothly across frames');
        }

        // Step through remaining steps & verify zero vertical layout shift across stage, array, and code panel
        await page.evaluate(() => document.querySelectorAll('.dsa-transport-buttons button')[0].click());
        await page.waitForTimeout(100);

        const layoutSeries = [];
        const totalMatch = await page.locator('.dsa-transport .dsa-step-counter').textContent();
        const totalSteps = Number((totalMatch || '').split('/')[1]?.trim() || 1);

        for (let i = 0; i < totalSteps; i += 1) {
          if (i > 0) {
            await page.evaluate(() => document.querySelectorAll('.dsa-transport-buttons button')[3].click());
            await page.waitForTimeout(120);
          }
          const rect = await page.evaluate(() => {
            const box = (sel) => {
              const e = document.querySelector(sel);
              if (!e) return null;
              const b = e.getBoundingClientRect();
              return { top: b.top, height: b.height };
            };
            const codeList = document.querySelector('.dsa-code-list');
            return {
              stage: box('.dsa-stage-card'),
              arrayRow: box('.dsa-array-row'),
              codeList: box('.dsa-code-list'),
              codeOverflowX: codeList ? codeList.scrollWidth > codeList.clientWidth + 1 : false
            };
          });
          layoutSeries.push(rect);
        }

        const drift = (vals) => Math.max(...vals) - Math.min(...vals);
        assert.ok(drift(layoutSeries.map((s) => s.stage.height)) <= 1, 'Stage height shifted across steps');
        assert.ok(drift(layoutSeries.map((s) => s.codeList.height)) <= 1, 'Code panel height shifted across steps');
        assert.ok(drift(layoutSeries.map((s) => s.codeList.top)) <= 1, 'Code panel top shifted across steps');
        const arrayRows = layoutSeries.map((s) => s.arrayRow?.top).filter((v) => typeof v === 'number');
        if (arrayRows.length > 0) {
          assert.ok(drift(arrayRows) <= 1, 'Array row baseline shifted across steps');
        }
        assert.equal(layoutSeries.some((s) => s.codeOverflowX), false, 'Unexpected horizontal code overflow on desktop');

        // Language tabs + Dark theme toggle + Mobile viewport overflow check
        const langTabs = page.locator('.dsa-lang-tab');
        const langCount = await langTabs.count();
        if (langCount > 1) {
          await langTabs.nth(1).click();
          await page.waitForTimeout(80);
          assert.equal(await langTabs.nth(1).getAttribute('aria-selected'), 'true');
        }

        await page.locator('.dsa-header-actions button').first().click();
        await page.waitForTimeout(80);
        assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark');

        // For animations with Binary Search variant tabs + stacked/crossed pointers: verify zero pointer overlap & crossed bounds
        const hasBsVariants = (await page.locator('.bs-variant-tab').count()) >= 3;
        if (hasBsVariants) {
          // Stacked pointers on target = 38 (low === high === 6) must not collide vertically
          await page.locator('#dsa-field-target').fill('38');
          await page.locator('form button[type="submit"]').click();
          await page.waitForTimeout(80);
          await page.evaluate(() => document.querySelectorAll('.dsa-transport-buttons button')[4].click());
          await page.waitForTimeout(650);
          const stacked = await page.evaluate(() => {
            const lo = document.querySelector('.dsa-gliding-pointer[data-pointer="low"]')?.getBoundingClientRect();
            const hi = document.querySelector('.dsa-gliding-pointer[data-pointer="high"]')?.getBoundingClientRect();
            return { lo, hi };
          });
          assert.ok(stacked.lo && stacked.hi, 'Expected low and high pointers on single-element convergence');
          assert.ok(stacked.hi.bottom <= stacked.lo.top - 1, `Stacked pointer stems overlapped: high.bottom=${stacked.hi.bottom} vs low.top=${stacked.lo.top}`);

          // Crossed pointers on Not Found (target = 20 -> low = 5, high = 4) stay visible with low right of high
          await page.locator('#dsa-field-target').fill('20');
          await page.locator('form button[type="submit"]').click();
          await page.waitForTimeout(80);
          await page.evaluate(() => document.querySelectorAll('.dsa-transport-buttons button')[4].click());
          await page.waitForTimeout(650);
          const crossed = await page.evaluate(() => {
            const lo = document.querySelector('.dsa-gliding-pointer[data-pointer="low"]');
            const hi = document.querySelector('.dsa-gliding-pointer[data-pointer="high"]');
            return {
              loOp: lo ? Number(getComputedStyle(lo).opacity) : 0,
              hiOp: hi ? Number(getComputedStyle(hi).opacity) : 0,
              loLeft: lo ? lo.getBoundingClientRect().left : 0,
              hiLeft: hi ? hi.getBoundingClientRect().left : 0
            };
          });
          assert.ok(crossed.loOp > 0.9 && crossed.hiOp > 0.9, 'Expected crossed low & high pointers to stay visible on Not Found');
          assert.ok(crossed.loLeft > crossed.hiLeft, 'Expected crossed low pointer to sit right of high pointer');

          // Switch to Lower Bound and Upper Bound tabs cleanly
          await page.locator('.bs-variant-tab').nth(1).click();
          await page.waitForTimeout(100);
          await page.locator('.bs-variant-tab').nth(2).click();
          await page.waitForTimeout(100);
          await page.locator('.bs-variant-tab').nth(0).click();
          await page.waitForTimeout(80);
        }

        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(120);
        const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        assert.equal(mobileOverflow, false, 'Page overflowed horizontally at 375px mobile width');

        // Reduced motion emulation snaps cleanly with zero errors
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.evaluate(() => document.querySelectorAll('.dsa-transport-buttons button')[0].click());
        await page.waitForTimeout(80);

        assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join('; ')}`);
        assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join('; ')}`);
        assert.deepEqual(externalRequests, [], `External network requests: ${externalRequests.join('; ')}`);
      } finally {
        await page.close();
      }
    }
  });
});
