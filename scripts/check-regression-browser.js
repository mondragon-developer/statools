import assert from 'node:assert/strict';
import process from 'node:process';
import puppeteer from 'puppeteer';
import { createServer } from 'vite';

const base = process.argv[2] || 'http://127.0.0.1:5182';
const server = process.argv[2] ? null : await createServer({
  server: { host: '127.0.0.1', port: 5182, strictPort: true, hmr: false },
});
await server?.listen();
let browser;
try {
  browser = await puppeteer.launch({ args: process.env.PUPPETEER_NO_SANDBOX ? ['--no-sandbox'] : [] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(new URL('/calculators/correlation-regression', base).href);
  await page.waitForSelector('#corr-input-x');
  const press = text => page.evaluate(name => {
    [...document.querySelectorAll('main button')].find(b => b.textContent.startsWith(name)).click();
  }, text);
  const calculate = async () => {
    await press('Calculate');
    await page.waitForSelector('main figure canvas');
  };

  // Check the actual colored line, excluding the legend. A correctly sized
  // card can still contain a collapsed canvas with a nearly flat line.
  async function checkSlope(sign) {
    await page.waitForFunction(() => {
      const plots = [...document.querySelectorAll('main figure canvas')];
      return plots.length === 2 && plots.every(c => c.width === c.clientWidth && c.width <= innerWidth && c.height >= 280);
    });
    const rise = await page.$eval('main figure canvas', canvas => {
      const { width, height } = canvas;
      const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data;
      let left, right;
      for (let x = 0; x < width; x++) {
        for (let y = 50; y < height; y++) {
          const i = (y * width + x) * 4;
          if (pixels[i] === 180 && pixels[i + 1] === 83 && pixels[i + 2] === 9 && pixels[i + 3] === 255) {
            left ??= y;
            right = y;
            break;
          }
        }
      }
      return left - right;
    });
    assert.ok(sign * rise > 85, `Expected a visible slope with sign ${sign}, got a rise of ${rise}px`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }

  await press('Study Hours vs Exam Scores');
  await calculate();
  await page.click('main input[type="checkbox"]');
  await checkSlope(1);
  await page.click('main details summary');
  const row = await page.$$eval('main details tbody tr:first-child td', cells => cells.map(c => c.textContent));
  assert.deepEqual(row, ['2', '65', '72.8095', '-7.8095']);
  await page.type('#corr-input-x', '1');
  assert.equal(await page.$('main figure canvas'), null, 'Stale plot after an edit');

  await press('Price vs Demand');
  await calculate();
  await checkSlope(-1);
  for (const width of [390, 320]) {
    await page.setViewport({ width, height: 844 });
    await checkSlope(-1);
  }
  assert.deepEqual(errors, []);
  console.log('Regression and residual plots passed at 1280, 390 and 320 pixels.');
} finally {
  await browser?.close();
  await server?.close();
}
