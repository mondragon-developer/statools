import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';
import { createServer } from 'vite';

// Browser checks for the Confidence Interval and Sample Size calculators: study-guide
// answers, validation that points to the field at fault, keyboard use, scenarios, the
// chart dialog, extreme inputs, phone widths down to 320 px, and an axe-core WCAG scan
// of each state.

const baseUrl = process.argv[2] || 'http://127.0.0.1:5181';
const server = process.argv[2] ? null : await createServer({ server: { host: '127.0.0.1', port: 5181, strictPort: true, hmr: false } });
await server?.listen();
const axePath = fileURLToPath(new URL('../node_modules/axe-core/axe.min.js', import.meta.url));
let browser;
try {
  // Containers that run as root need PUPPETEER_NO_SANDBOX=1.
  browser = await puppeteer.launch({ headless: true, args: process.env.PUPPETEER_NO_SANDBOX ? ['--no-sandbox'] : [] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.setViewport({ width: 1280, height: 1000 });

  async function open(path, readySelector) {
    await page.goto(new URL(path, baseUrl).href);
    await page.waitForSelector(readySelector);
    await page.addScriptTag({ path: axePath });
  }
  async function setInput(selector, value) {
    await page.$eval(selector, (input, next) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, next);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
  }
  const choose = (name, value) => page.click(`input[name="${name}"][value="${value}"]`);
  const pressButton = (text) => page.evaluate((label) => {
    [...document.querySelectorAll('main button')].find(button => button.textContent.includes(label)).click();
  }, text);
  const mainText = () => page.$eval('main', main => main.innerText);
  // The value shown beside a label in a results box.
  const resultValue = (label) => page.evaluate((wanted) => {
    const term = [...document.querySelectorAll('main dt')].find(dt => dt.textContent.trim().startsWith(wanted));
    return term?.nextElementSibling.textContent.trim();
  }, label);
  const errorText = (id) => page.$eval(id, element => element.textContent);
  async function scan(state) {
    const violations = await page.evaluate(async () => {
      const result = await window.axe.run(document.querySelector('main'), {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      });
      return result.violations.map(({ id, nodes }) => `${id}: ${nodes.map(node => node.target.join(' ')).join(' | ')}`);
    });
    assert.deepEqual(violations, [], `axe violations (${state})`);
  }
  // 390 px is a common phone; 320 px is the width WCAG 1.4.10 (Reflow) asks for.
  async function noHorizontalOverflow() {
    for (const width of [390, 320]) {
      await page.setViewport({ width, height: 844 });
      // The chart resizes a moment after the viewport does, so wait for it to settle.
      await page.waitForFunction(() => document.querySelector('main canvas').getBoundingClientRect().right <= window.innerWidth);
      const overflow = await page.evaluate(() => [...document.querySelectorAll('main *')]
        .filter(el => el.getBoundingClientRect().right > window.innerWidth)
        .map(el => `${el.tagName}.${el.className}: ${el.getBoundingClientRect().right}`).slice(0, 10));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${width}px: ${JSON.stringify(overflow)}`);
    }
    await page.setViewport({ width: 1280, height: 1000 });
  }

  // ---------- Confidence Interval ----------
  await open('/calculators/confidence-interval', '#ci-successes');
  assert.equal(await page.title(), 'Confidence Interval Calculator — MDragon Data Tools');
  await scan('confidence interval, before calculating');

  // Study guide: 120 of 200 at 95% is (0.532, 0.668). Enter submits the form.
  await page.focus('#ci-sampleSize');
  await page.keyboard.press('Enter');
  await page.waitForSelector('main canvas');
  assert.equal(await resultValue('Lower Limit'), '0.5321');
  assert.equal(await resultValue('Upper Limit'), '0.6679');
  assert.equal(await resultValue('Critical Value (z*)'), '1.9600');
  assert.equal(await resultValue('Margin of Error (E)'), '0.0679');
  assert.match(await mainText(), /We are 95% confident that the true population proportion is between 0\.5321 and 0\.6679 \(53\.21% to 66\.79%\)/);
  assert.match(await page.$eval('main canvas[role="img"]', chart => chart.getAttribute('aria-label')), /95% confidence interval from 0\.5321 to 0\.6679/);
  await scan('confidence interval, proportion result');

  // Lesson mission: 0.87 of 400 at 90%, 95%, 99%.
  await choose('inputStyle', 'proportion');
  await setInput('#ci-proportion', '0.87');
  await setInput('#ci-sampleSize', '400');
  for (const [level, lower, upper] of [['90', '0.8423', '0.8977'], ['95', '0.8370', '0.9030'], ['99', '0.8267', '0.9133']]) {
    await page.click(`button[aria-label="${level}% confidence"]`);
    assert.equal(await page.$eval(`button[aria-label="${level}% confidence"]`, button => button.getAttribute('aria-pressed')), 'true');
    await pressButton('Calculate Interval');
    await page.waitForFunction((wanted) => document.querySelector('main').innerText.includes(`${wanted}% Confidence Interval`), {}, level);
    assert.equal(await resultValue('Lower Limit'), lower);
    assert.equal(await resultValue('Upper Limit'), upper);
  }

  // Mean with sigma unknown uses t: n = 15, mean 72, s = 8 at 90% is (68.36, 75.64).
  await page.select('#ci-parameter', 'mean');
  await page.waitForSelector('#ci-mean');
  await setInput('#ci-confidenceLevel', '90');
  await pressButton('Calculate Interval');
  await page.waitForSelector('main canvas');
  assert.equal(await resultValue('Critical Value (t*)'), '1.7613');
  assert.equal(await resultValue('Degrees of Freedom'), '14');
  assert.equal(await resultValue('Lower Limit'), '68.3619');
  assert.equal(await resultValue('Upper Limit'), '75.6381');
  await scan('confidence interval, mean result');

  // Sigma known switches to z: n = 50, mean 100, sigma 15 at 95% is (95.84, 104.16).
  await choose('sigma', 'known');
  await setInput('#ci-mean', '100');
  await setInput('#ci-standardDeviation', '15');
  await setInput('#ci-sampleSize', '50');
  await setInput('#ci-confidenceLevel', '95');
  await pressButton('Calculate Interval');
  await page.waitForFunction(() => document.querySelector('main').innerText.includes('Critical Value (z*)'));
  assert.equal(await resultValue('Lower Limit'), '95.8423');
  assert.equal(await resultValue('Upper Limit'), '104.1577');
  assert.equal(await resultValue('Degrees of Freedom'), undefined);

  // Invalid input: the message names the problem, the field is marked, and it gets focus.
  for (const [selector, value, message] of [
    ['#ci-standardDeviation', '0', /Standard deviation must be greater than 0/],
    ['#ci-standardDeviation', '', /valid number for standard deviation/],
    ['#ci-sampleSize', '12.5', /Sample size must be a whole number/],
    ['#ci-confidenceLevel', '0.95', /type 95, not 0\.95/],
    ['#ci-confidenceLevel', '100', /Confidence level must be greater than 0% and less than 100%/],
    ['#ci-confidenceLevel', '99.99999', /Confidence level must be 99\.9999% or lower/],
  ]) {
    const previous = await page.$eval(selector, input => input.value);
    await setInput(selector, value);
    await pressButton('Calculate Interval');
    await page.waitForFunction((id) => document.querySelector(id).getAttribute('aria-invalid') === 'true', {}, selector);
    assert.match(await errorText('#ci-error'), message);
    assert.equal(await page.$eval(selector, input => input.getAttribute('aria-describedby')), 'ci-error');
    assert.equal(await page.evaluate(() => `#${document.activeElement.id}`), selector);
    assert.equal(await page.$('main canvas'), null);
    await setInput(selector, previous);
  }
  await setInput('#ci-sampleSize', '');
  await pressButton('Calculate Interval');
  await page.waitForFunction(() => document.querySelector('#ci-sampleSize').getAttribute('aria-invalid') === 'true');
  await scan('confidence interval, error shown');

  await page.select('#ci-parameter', 'proportion');
  await page.waitForSelector('#ci-successes');
  assert.equal(await errorText('#ci-error'), '');
  await setInput('#ci-successes', '250');
  await pressButton('Calculate Interval');
  await page.waitForFunction(() => document.querySelector('#ci-successes').getAttribute('aria-invalid') === 'true');
  assert.match(await errorText('#ci-error'), /Successes cannot be larger than the sample size/);

  // Switching how the sample is given removes the message about the field that left,
  // and carries the sample over: 150 of 200 becomes 0.75, and 0.6 of 200 becomes 120.
  await choose('inputStyle', 'proportion');
  await page.waitForSelector('#ci-proportion');
  assert.equal(await errorText('#ci-error'), '');
  await choose('inputStyle', 'count');
  await page.waitForSelector('#ci-successes');
  await setInput('#ci-successes', '150');
  await choose('inputStyle', 'proportion');
  await page.waitForSelector('#ci-proportion');
  assert.equal(await page.$eval('#ci-proportion', input => input.value), '0.75');
  await setInput('#ci-proportion', '0.6');
  await choose('inputStyle', 'count');
  await page.waitForSelector('#ci-successes');
  assert.equal(await page.$eval('#ci-successes', input => input.value), '120');

  // A rounded proportion just under the minimum is not printed as "10 ≥ 10".
  await choose('inputStyle', 'proportion');
  await page.waitForSelector('#ci-proportion');
  await setInput('#ci-proportion', '0.111');
  await setInput('#ci-sampleSize', '90');
  await pressButton('Calculate Interval');
  await page.waitForFunction(() => document.querySelector('main').innerText.includes('np̂ = 9.99'));
  assert.match(await mainText(), /Not met:\s+Successes np̂ = 9\.99 ≥ 10/);
  await choose('inputStyle', 'count');
  await page.waitForSelector('#ci-successes');

  // A small sample is flagged, and its limit is kept inside 0 to 1.
  await setInput('#ci-successes', '1');
  await setInput('#ci-sampleSize', '20');
  await pressButton('Calculate Interval');
  await page.waitForSelector('main canvas');
  assert.equal(await resultValue('Lower Limit'), '0.0000');
  assert.match(await mainText(), /Not met:\s+Successes np̂ = 1 ≥ 10/);
  assert.match(await mainText(), /One or more conditions fail/);

  // Every member the same: nothing to draw, no chart buttons, and the result is not
  // presented as a real interval.
  await setInput('#ci-successes', '20');
  await pressButton('Calculate Interval');
  await page.waitForFunction(() => document.querySelector('main').innerText.includes('There is no curve to draw'));
  assert.equal(await page.$('main canvas'), null);
  assert.match(await mainText(), /No Usable Interval/);
  assert.match(await mainText(), /That does not mean the population proportion is exactly 1\.0000/);
  assert.doesNotMatch(await mainText(), /We are 95% confident/);
  assert.doesNotMatch(await mainText(), /View Larger Chart|Download PNG/);
  assert.match(await mainText(), /Copy Results/);
  await scan('confidence interval, sample with no spread');

  // A very large sample: t* stays just above z* (a library error used to shrink it).
  await page.select('#ci-parameter', 'mean');
  await page.waitForSelector('#ci-mean');
  await setInput('#ci-mean', '320000');
  await setInput('#ci-standardDeviation', '45000');
  await setInput('#ci-sampleSize', '1000000000');
  await setInput('#ci-confidenceLevel', '99');
  await pressButton('Calculate Interval');
  await page.waitForSelector('main canvas');
  assert.equal(await resultValue('Critical Value (t*)'), '2.5758');
  // Six-digit means are the widest rows: they must still fit a 320 px screen.
  await noHorizontalOverflow();

  // Scenarios fill the form; the dialog traps focus and Escape returns it.
  await pressButton('Exam Scores');
  assert.equal(await page.$eval('#ci-parameter', select => select.value), 'mean');
  assert.equal(await page.$eval('#ci-confidenceLevel', input => input.value), '90');
  assert.equal(await page.$('main canvas'), null);
  await pressButton('Calculate Interval');
  await page.waitForSelector('main canvas');
  assert.equal(await resultValue('Upper Limit'), '75.6381');
  await pressButton('View Larger Chart');
  await page.waitForSelector('[role="dialog"]');
  assert.ok(await page.evaluate(() => document.querySelector('[role="dialog"]').contains(document.activeElement)));
  await scan('confidence interval, chart dialog');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  assert.match(await page.evaluate(() => document.activeElement.textContent), /View Larger Chart/);
  await noHorizontalOverflow();

  // ---------- Sample Size ----------
  await open('/calculators/sample-size', '#ss-marginOfError');
  assert.equal(await page.title(), 'Sample Size Calculator — MDragon Data Tools');
  await scan('sample size, before calculating');

  // Poll with no earlier estimate: E = 0.03 at 95% needs 1068.
  await page.focus('#ss-marginOfError');
  await page.keyboard.press('Enter');
  await page.waitForSelector('main canvas');
  assert.equal(await resultValue('Required Sample Size (n)'), '1,068');
  assert.equal(await resultValue('Formula Result'), '1067.0719');
  assert.equal(await resultValue('Proportion Used (p̂)'), '0.5');
  assert.match(await mainText(), /within ±0\.03 \(3 percentage points\) with 95% confidence, you need a random sample of at least 1,068/);
  assert.match(await mainText(), /cutting E in half to 0\.015 would need\s+n = 4,269/);
  assert.doesNotMatch(await mainText(), /Textbook tables round/);
  await scan('sample size, proportion result');

  // An earlier estimate shrinks the sample; 99% shows the rounded-table note.
  await choose('hasEstimate', 'yes');
  await page.waitForSelector('#ss-estimatedProportion');
  await pressButton('Calculate Sample Size');
  await page.waitForFunction(() => document.querySelector('#ss-estimatedProportion').getAttribute('aria-invalid') === 'true');
  assert.match(await errorText('#ss-error'), /valid number for the estimated proportion/);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'ss-estimatedProportion');
  await setInput('#ss-estimatedProportion', '0.2');
  await pressButton('Calculate Sample Size');
  await page.waitForSelector('main canvas');
  assert.equal(await resultValue('Required Sample Size (n)'), '683');
  await choose('hasEstimate', 'no');
  await page.click('button[aria-label="99% confidence"]');
  await pressButton('Calculate Sample Size');
  await page.waitForFunction(() => document.querySelector('main').innerText.includes('99% (yours)'));
  assert.equal(await resultValue('Required Sample Size (n)'), '1,844');
  assert.match(await mainText(), /with z\* = 2\.58 the answer is n = 1,849; with z\* = 2\.575 the answer is n = 1,842/);

  // Mean: sigma 10, E = 2 at 95% gives 96.04, rounded up to 97.
  await page.select('#ss-parameter', 'mean');
  await page.waitForSelector('#ss-standardDeviation');
  await page.click('button[aria-label="95% confidence"]');
  await pressButton('Calculate Sample Size');
  await page.waitForSelector('main canvas');
  assert.equal(await resultValue('Required Sample Size (n)'), '97');
  assert.equal(await resultValue('Formula Result'), '96.0365');
  const table = await page.$$eval('main table tbody tr', rows => rows.map(row => [...row.cells].map(cell => cell.textContent.trim())));
  assert.deepEqual(table, [['90%', '1.6449', '68'], ['95% (yours)', '1.9600', '97'], ['99%', '2.5758', '166']]);
  assert.match(await mainText(), /Round up[^\n]*\n\s*n = 97/);
  await scan('sample size, mean result');

  // A tiny sample: halving the margin does not need "four times as many", so it is not claimed.
  await setInput('#ss-standardDeviation', '1');
  await setInput('#ss-marginOfError', '5');
  await pressButton('Calculate Sample Size');
  await page.waitForFunction(() => document.querySelector('main').innerText.includes('cutting E in half to 2.5'));
  assert.equal(await resultValue('Required Sample Size (n)'), '1');
  assert.doesNotMatch(await mainText(), /about four times as many\./);

  // Extreme inputs: the answer is never below the formula result, and a "what if" that
  // cannot be calculated is left out instead of blanking the page.
  await setInput('#ss-standardDeviation', '40');
  await setInput('#ss-marginOfError', '0.000001');
  await pressButton('Calculate Sample Size');
  await page.waitForFunction(() => document.querySelector('main').innerText.includes('6,146,334,113,110,604'));
  assert.equal(await resultValue('Required Sample Size (n)'), '6,146,334,113,110,604');
  assert.doesNotMatch(await mainText(), /cutting E in half/);
  assert.deepEqual(await page.$$eval('main table tbody tr', rows => rows.map(row => row.cells[0].textContent.trim())), ['90%', '95% (yours)']);
  await setInput('#ss-standardDeviation', '10');
  await setInput('#ss-marginOfError', '2');

  for (const [selector, value, message] of [
    ['#ss-marginOfError', '0', /Margin of error must be greater than 0/],
    ['#ss-marginOfError', '', /valid number for margin of error/],
    ['#ss-standardDeviation', '-4', /Standard deviation must be greater than 0/],
    ['#ss-confidenceLevel', '0.9', /type 90, not 0\.9/],
  ]) {
    const previous = await page.$eval(selector, input => input.value);
    await setInput(selector, value);
    await pressButton('Calculate Sample Size');
    await page.waitForFunction((id) => document.querySelector(id).getAttribute('aria-invalid') === 'true', {}, selector);
    assert.match(await errorText('#ss-error'), message);
    assert.equal(await page.evaluate(() => `#${document.activeElement.id}`), selector);
    assert.equal(await page.$('main canvas'), null);
    await setInput(selector, previous);
  }
  await page.select('#ss-parameter', 'proportion');
  await page.waitForSelector('input[name="hasEstimate"]');
  await setInput('#ss-marginOfError', '3');
  await pressButton('Calculate Sample Size');
  await page.waitForFunction(() => document.querySelector('#ss-marginOfError').getAttribute('aria-invalid') === 'true');
  assert.match(await errorText('#ss-error'), /For 3 percentage points, enter 0\.03/);
  await scan('sample size, error shown');

  // Choosing "No - use 0.5" removes a message about the estimate field, which is gone.
  await setInput('#ss-marginOfError', '0.03');
  await choose('hasEstimate', 'yes');
  await page.waitForSelector('#ss-estimatedProportion');
  await setInput('#ss-estimatedProportion', '1.5');
  await pressButton('Calculate Sample Size');
  await page.waitForFunction(() => document.querySelector('#ss-estimatedProportion').getAttribute('aria-invalid') === 'true');
  await choose('hasEstimate', 'no');
  await page.waitForFunction(() => !document.querySelector('#ss-estimatedProportion'));
  assert.equal(await errorText('#ss-error'), '');

  await pressButton('Defect Rate');
  assert.equal(await page.$eval('#ss-estimatedProportion', input => input.value), '0.10');
  await pressButton('Calculate Sample Size');
  await page.waitForSelector('main canvas');
  assert.equal(await resultValue('Required Sample Size (n)'), '1,493');
  await pressButton('IQ Scores');
  await pressButton('Calculate Sample Size');
  await page.waitForSelector('main canvas');
  assert.equal(await resultValue('Required Sample Size (n)'), '68');
  await pressButton('View Larger Chart');
  await page.waitForSelector('[role="dialog"]');
  await scan('sample size, chart dialog');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('[role="dialog"]'));
  await noHorizontalOverflow();

  // Both calculators are reachable from the list and named in the breadcrumb.
  await page.goto(new URL('/calculators', baseUrl).href);
  await page.waitForSelector('a[href$="/calculators/confidence-interval"]');
  await page.click('a[href$="/calculators/sample-size"]');
  await page.waitForSelector('#ss-marginOfError');
  assert.equal(await page.$eval('nav[aria-label="Breadcrumb"] [aria-current="page"]', item => item.textContent), 'Sample Size');

  assert.deepEqual(errors, []);
  console.log('Estimation browser checks passed: study-guide answers, z and t intervals, sample sizes, validation and focus, scenarios, chart dialog, extreme inputs, widths down to 320 px, and axe WCAG scans.');
} finally {
  await browser?.close();
  await server?.close();
}
