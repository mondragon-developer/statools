import assert from 'node:assert/strict';
import puppeteer from 'puppeteer';
import { createServer } from 'vite';

const baseUrl = process.argv[2] || 'http://127.0.0.1:5179';
const server = process.argv[2] ? null : await createServer({ server: { host: '127.0.0.1', port: 5179, strictPort: true, hmr: false } });
await server?.listen();
let browser;
try {
  browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewport({ width: 1280, height: 1000 });
  await page.goto(new URL('/calculators/poisson', baseUrl).href);
  await page.waitForSelector('#poisson-lambda');
  async function setInput(id, value) {
    await page.$eval(id, (input, next) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, next);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  }
  const result = () => page.evaluate(() => document.body.innerText.match(/Probability = ([\d.e+-]+)/)?.[1]);
  await setInput('#poisson-lambda', '1250.375');
  await setInput('#poisson-target-value', '1250');
  await page.waitForFunction(() => document.body.innerText.includes('1250.375'));
  assert.ok(Number(await result()) > 0.01);
  assert.equal(await page.$eval('#poisson-lambda', el => el.value), '1250.375');
  await setInput('#poisson-lambda', '1000000');
  await setInput('#poisson-target-value', '1000000');
  assert.ok(Math.abs(Number(await result()) - 0.000398942247156) < 1e-14);
  for (const mode of ['atMost', 'atLeast']) {
    await page.click(`input[value="${mode}"]`);
    assert.ok(Number(await result()) > 0.5 && Number(await result()) < 0.501);
  }
  await setInput('#poisson-lambda', '5');
  await setInput('#poisson-target-value', '50');
  assert.ok(Number(await result()) > 0 && Number(await result()) < 1e-30);
  for (const [id, value] of [['#poisson-target-value', '2.5'], ['#poisson-target-value', '1000001'], ['#poisson-target-value', '']]) {
    await setInput(id, value);
    assert.equal(await page.$eval(id, el => el.getAttribute('aria-invalid')), 'true');
    assert.equal(await result(), undefined);
  }
  await setInput('#poisson-target-value', '50');
  for (const value of ['0', '-1', '1000001', '']) {
    await setInput('#poisson-lambda', value);
    assert.equal(await result(), undefined);
  }
  await page.evaluate(() => [...document.querySelectorAll('button')].find(el => el.textContent.includes('Traffic Safety')).click());
  assert.equal(await page.$eval('#poisson-lambda', el => el.value), '1.5');
  assert.equal(await page.$eval('#poisson-target-value', el => el.value), '1');
  assert.ok(Number(await result()) > 0);
  await page.setViewport({ width: 390, height: 844 });
  await page.waitForFunction(() => document.querySelector('canvas').getBoundingClientRect().width < 390);
  const overflow = await page.evaluate(() => [...document.querySelectorAll('main *')]
    .filter(el => el.getBoundingClientRect().right > window.innerWidth)
    .map(el => `${el.tagName}.${el.className}: ${el.getBoundingClientRect().right}`).slice(0, 10));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), JSON.stringify(overflow));
  assert.deepEqual(errors, []);
  console.log('Poisson browser checks passed: decimal and million-scale inputs, all modes, tiny tails, validation, examples, and mobile width.');
} finally {
  await browser?.close();
  await server?.close();
}
