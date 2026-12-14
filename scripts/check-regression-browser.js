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

  const preview = 'table[aria-labelledby="pairs-title"]';
  const rows = () => page.$$eval(preview + ' tbody tr', items =>
    items.map(row => [...row.cells].map(cell => cell.textContent)));
  const status = () => page.$eval('#corr-error', el => el.textContent);
  const calculateDisabled = () => page.$eval('button[aria-describedby="corr-error"]', el => el.disabled);
  const equation = () => page.$eval('main', el => el.innerText);
  await press('Age vs Reaction Time');
  assert.equal(await page.$eval('#corr-name-x', el => el.value), 'Age');
  assert.equal(await page.$eval('#corr-name-y', el => el.value), 'Reaction Time');
  assert.match(await page.$eval('#corr-input-x', el => el.labels[0].textContent), /Independent.*Age/);
  const ageRows = await rows();
  assert.equal(ageRows.length, 10);
  assert.deepEqual(ageRows[0], ['1', '20', '180']);
  assert.deepEqual(ageRows.at(-1), ['10', '65', '305']);
  await calculate();
  assert.ok((await equation()).includes('ŷ = 110.3030 + 2.7576x'));
  assert.ok((await equation()).includes('Predicted Reaction Time = 110.3030 + 2.7576 × Age'));
  await press('Clear');
  assert.deepEqual(await rows(), []);
  assert.equal(await status(), '');
  assert.equal(await calculateDisabled(), true);

  await page.type('#corr-name-x', 'Time');
  await page.type('#corr-name-y', 'Distance');
  await page.type('#corr-input-x', '0,1,2');
  await page.type('#corr-input-y', '1');
  assert.match(await status(), /same number/);
  assert.equal(await calculateDisabled(), true);
  await page.type('#corr-input-y', ',,5');
  assert.deepEqual(await rows(), [['1', '0', '1'], ['2', '1', 'Missing'], ['3', '2', '5']]);
  assert.match(await status(), /Missing Y in row 2/);
  assert.equal(await calculateDisabled(), true);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.type('3');
  assert.equal(await calculateDisabled(), false);
  assert.match(await status(), /3 complete pairs/);
  await calculate();
  assert.ok((await equation()).includes('Predicted Distance = 1.0000 + 2.0000 × Time'));
  await page.type('#corr-name-x', ' (s)');
  assert.ok((await equation()).includes('Predicted Distance = 1.0000 + 2.0000 × Time (s)'));
  assert.match(await page.$eval('main figure canvas', el => el.getAttribute('aria-label')), /Distance versus Time/);
  console.log('Sample and custom names, paired data, validation and equations passed.');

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
    assert.ok(await page.$eval(preview, table => table.scrollWidth <= table.parentElement.clientWidth));
  }
  assert.deepEqual(errors, []);
  console.log('Regression and residual plots passed at 1280, 390 and 320 pixels.');
} finally {
  await browser?.close();
  await server?.close();
}
