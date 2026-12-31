// Browser checks require Playwright and Chrome. Serve dist at the local URL first.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const solutions = require('./test.cjs');
const url = process.env.CASCADE_URL || 'http://127.0.0.1:8176/';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    await Promise.all(
      [false, true].map(async (mobile) => {
        const context = await b.newContext({
          viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 760 },
          isMobile: mobile,
          hasTouch: mobile,
          reducedMotion: 'reduce',
        });
        const page = await context.newPage(),
          errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        page.setDefaultTimeout(3600);
        await page.goto(url);
        const click = (s) => (mobile ? page.locator(s).tap() : page.locator(s).click());
        const act = (n) => click('[data-action="' + n + '"]'),
          tool = (t) => click('[data-tool="' + t + '"]'),
          node = (i) => click('[data-id="' + i + '"]');
        const run = async () => {
          await act('run');
          await page.locator('.feedback').waitFor();
        };
        const result = () => page.locator('.feedback h2').innerText();
        await click('#sound');
        await click('#how');
        await click('dialog .iconbtn');
        await act('hint');
        await click('dialog .iconbtn');
        await click('#more');
        await click('#fit');
        await run();
        assert.equal(await result(), 'Blackout!');
        await act('analysis');
        await click('dialog .iconbtn');
        await act('stop');
        await tool('line');
        await node(0);
        await node(2);
        assert.match(await page.innerText('#notice'), /already connected/i);
        await node(3);
        await act('undo');
        await tool('battery');
        await node(4);
        await act('reset');
        for (const [i, solution] of solutions.entries()) {
          for (const move of solution) {
            await tool(move.type);
            await node(move.a);
            if (move.b !== undefined) await node(move.b);
          }
          await run();
          assert.equal(await result(), 'Grid secured!');
          assert.equal(await page.locator('#panel .earned').count(), 3);
          if (i < solutions.length - 1) await act('next');
        }
        await page.reload();
        await act('levels');
        assert.equal(await page.locator('.levelcard .earned').count(), 24);
        await click('dialog .iconbtn');
        await click('#sandbox');
        await act('reset');
        const empty = (x, y) =>
          page
            .locator('#world')
            .boundingBox()
            .then((r) =>
              mobile
                ? page.touchscreen.tap(r.x + x * r.width, r.y + y * r.height)
                : page.mouse.click(r.x + x * r.width, r.y + y * r.height),
            );
        await tool('wind');
        await empty(0.21, 0.36);
        await tool('relay');
        await empty(0.48, 0.58);
        await tool('hospital');
        await empty(0.8, 0.45);
        await tool('line');
        await node(0);
        await node(1);
        await node(1);
        await node(2);
        await tool('strike');
        await node(1);
        await run();
        assert.equal(await result(), 'Blackout!');
        await act('stop');
        await tool('move');
        await node(2);
        await empty(0.72, 0.74);
        assert.ok(await page.evaluate(() => map.nodes[2].y > 70));
        if (!mobile) {
          const p = await page.locator('[data-id="2"]').boundingBox();
          await page.mouse.move(p.x + p.width / 2, p.y + p.height / 2);
          await page.mouse.down();
          await page.mouse.move(p.x, p.y - 100, { steps: 7 });
          await page.mouse.up();
          assert.ok(await page.evaluate(() => map.nodes[2].y < 70));
        }
        await tool('line');
        await node(0);
        await node(2);
        await run();
        assert.equal(await result(), 'Grid secured!');
        await act('risk');
        assert.equal(await page.locator('.riskrow').count(), 2);
        await click('dialog .iconbtn');
        await act('stop');
        const download = page.waitForEvent('download');
        await act('export');
        const path = await (await download).path();
        await act('reset');
        assert.equal(await page.locator('.island').count(), 0);
        const input = page.waitForEvent('filechooser');
        await act('import');
        await (await input).setFiles(path);
        await page.waitForSelector('.island');
        assert.equal(await page.locator('.island').count(), 3);
        await tool('delete');
        await node(2);
        await act('undo');
        await page.reload();
        await click('#sandbox');
        assert.equal(await page.locator('.island').count(), 3);
        await act('template');
        await click('[data-level="0"]');
        assert.equal(await page.locator('.island').count(), 6);
        await act('undo');
        assert.equal(await page.locator('.island').count(), 3);
        assert.deepEqual(errors, []);
        console.log(mobile ? 'Mobile passed' : 'Desktop passed');
        await context.close();
      }),
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
