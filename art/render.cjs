// Development artwork renderer. Requires playwright, Chrome and three@0.180.0.
const { chromium } = require('playwright');
const fs = require('node:fs'),
  path = require('node:path');
const three = path.resolve(path.dirname(require.resolve('three')), '..');
(async () => {
  const br = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    const pg = await br.newPage({ viewport: { width: 900, height: 900 } });
    pg.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text());
    });
    pg.on('pageerror', console.error);
    await pg.route('http://art/**', (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === '/')
        return route.fulfill({
          contentType: 'text/html',
          body: '<script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script><script type="module" src="/art.js"></script>',
        });
      return route.fulfill({
        contentType: 'application/javascript',
        path: url.pathname === '/art.js' ? path.join(__dirname, 'art.js') : three + url.pathname,
      });
    });
    await pg.goto('http://art/');
    await pg.waitForFunction(() => window.renderArt !== undefined);
    const names = process.argv.slice(2);
    for (const name of names.length ? names : await pg.evaluate(() => Object.keys(window.designs))) {
      const data = await pg.evaluate((name) => window.renderArt(name), name);
      fs.writeFileSync(
        path.join(__dirname, '../dist/assets/', name + '.webp'),
        Buffer.from(data.split(',')[1], 'base64'),
      );
      console.log(name);
    }
  } finally {
    await br.close();
  }
})();
