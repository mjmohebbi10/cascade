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
        page.on('pageerror', (e) => {
          console.error(e);
          errors.push(e.message);
        });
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
        const dragWire = async (from, to) => {
          const site = (i) => page.locator('[data-id="' + i + '"]');
          if (!mobile) return site(from).dragTo(site(to));
          const touch = await context.newCDPSession(page);
          const center = async (i) => {
            return site(i).evaluate((el) => {
              const rect = el.getBoundingClientRect();
              return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
            });
          };
          const a = await center(from),
            b = await center(to);
          const send = (type, ...touchPoints) =>
            touch.send('Input.dispatchTouchEvent', { type, touchPoints });
          await send('touchStart', a);
          await send('touchMove', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
          await send('touchMove', b);
          await send('touchEnd');
          await touch.detach();
        };
        const checkPlan = async (amount, saved) => {
          assert.equal(await page.evaluate(() => cost(plan)), amount);
          assert.equal(await page.locator('.island.secured').count(), saved);
        };
        const use = async (type, ...ids) => {
          await tool(type);
          for (const id of ids) await node(id);
        };
        assert.equal(await page.locator('.coach h2').innerText(), 'Choose Power line');
        assert.equal(await page.isDisabled('[data-action="run"]'), true);
        await node(0);
        assert.match(await page.innerText('#notice'), /Choose Power line/);
        await tool('line');
        await node(4);
        assert.match(await page.innerText('#notice'), /Wind Farm/);
        await dragWire(0, 3);
        await checkPlan(100, 1);
        await use('splitter', 1, 4);
        await checkPlan(100, 1);
        await node(5);
        await checkPlan(275, 3);
        await act('preview');
        assert.equal(await page.locator('.struck').count(), 1);
        await node(3);
        assert.match(await page.innerText('#notice'), /Wind Farm/);
        assert.equal(await page.locator('#wires .traced').count(), 1);
        await act('preview');
        await run();
        assert.equal(await result(), 'Grid secured!');
        await act('lessonNext');
        await use('rod', 2, 0);
        await use('shield', 3);
        await checkPlan(340, 4);
        await node(4);
        assert.match(await page.innerText('#notice'), /Solar Farm/);
        assert.equal(await page.locator('#wires .traced').count(), 3);
        await run();
        assert.equal(await result(), 'Grid secured!');
        await act('lessonNext');
        await use('generator', 3);
        await checkPlan(200, 2);
        await use('battery', 5);
        await checkPlan(350, 3);
        await node(5);
        assert.match(await page.innerText('#notice'), /battery/);
        assert.equal(await page.locator('#wires .traced').count(), 0);
        await run();
        assert.equal(await result(), 'Tutorial complete!');
        await act('lessonNext');
        assert.equal(await page.locator('.toolkit .tool').count(), 6);
        await checkPlan(0, 0);
        await act('preview');
        await tool('line');
        assert.doesNotMatch(await page.innerText('#mission'), /preview/i);
        await dragWire(0, 3);
        await checkPlan(100, 1);
        assert.match(await page.innerText('#notice'), /Hospital saved/);
        assert.match(await page.innerText('.forecast'), /Downtown and Homes/);
        await click('#how');
        await act('teach');
        await act('finishPractice');
        await checkPlan(100, 1);
        await act('undo');
        await tool('line');
        await dragWire(3, 5);
        await checkPlan(100, 0);
        assert.match(await page.innerText('.forecast'), /Line needs power/);
        assert.match(await page.innerText('#notice'), /connect to a source/i);
        await act('undo');
        await use('shield', 2);
        await checkPlan(250, 3);
        assert.match(await page.innerText('.forecast'), /Shield active/);
        await act('undo');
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
            if (move.c !== undefined) await node(move.c);
          }
          await run();
          assert.equal(await result(), 'Grid secured!');
          assert.equal(await page.locator('#panel .earned').count(), 3);
          if (i < solutions.length - 1) await act('next');
        }
        await page.reload();
        assert.equal(await page.locator('.coach').count(), 0);
        assert.ok(
          await page.evaluate(() =>
            [...document.images].every((img) => img.complete && img.naturalWidth > 0),
          ),
        );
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
