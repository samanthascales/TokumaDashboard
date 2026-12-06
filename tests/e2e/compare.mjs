import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
// Linear vs circular page: empty state, then the split of income and waste from the owner's own records.
// The app must be running at BASE_URL (see tests/README.md).
const SP = process.env.TEST_OUT ?? new URL('./output', import.meta.url).pathname;
mkdirSync(SP, { recursive: true });
const B = process.env.BASE_URL ?? 'http://localhost:4173/#/';
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('CERT')) errors.push(m.text()); });
const step = async (name, fn) => { try { await fn(); console.log('OK  ', name); } catch (e) { console.log('FAIL', name, '—', e.message.split('\n')[0]); } };

const sale = async (category, amount) => {
  await page.goto(B + 'app/money?new=txn'); await page.waitForTimeout(900);
  const d = page.getByRole('dialog');
  await d.locator('label:has-text("Category") select').selectOption(category);
  await d.locator('label:has-text("Amount") input').fill(String(amount));
  await d.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Transaction logged').first().waitFor();
};
const waste = async (what, kg, route) => {
  await page.goto(B + 'app/circularity?new=waste'); await page.waitForTimeout(1000);
  const d = page.getByRole('dialog');
  await d.locator('label:has-text("What was it?") input').fill(what);
  await d.locator('label:has-text("Weight (kg)") input').fill(String(kg));
  await d.locator('label:has-text("Where did it go?") select').selectOption(route);
  await d.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByText('Waste record added').first().waitFor();
};

await step('set up a service business', async () => {
  await page.goto(B + 'onboarding'); await page.waitForTimeout(600);
  await page.getByPlaceholder('Your business name').fill('Fix It Bikes');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByPlaceholder('e.g. We repair bikes and sell used parts').fill('Bike repair shop');
  await page.getByRole('button', { name: /^Services/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /Look around first/ }).click();
  await page.getByText('Good', { exact: false }).first().waitFor();
});

await step('the menu links to Linear vs circular, which starts empty', async () => {
  await page.getByRole('link', { name: 'Linear vs circular' }).first().click();
  await page.getByRole('heading', { name: 'Linear vs circular', level: 1 }).waitFor();
  await page.getByText('Nothing to compare yet').waitFor();
});

await step('income splits one-off sales from repair income', async () => {
  await sale('Service sale', 80);
  await sale('Repair service', 20);
  await page.goto(B + 'app/compare'); await page.waitForTimeout(900);
  const t = await page.getByTestId('compare-income').innerText();
  if (!t.includes('20% circular') || !t.includes('$80') || !t.includes('$20')) throw new Error(t.replace(/\n/g, ' | '));
  const m = await page.getByTestId('compare-materials').innerText();
  if (!m.includes('Only for businesses that sell products.')) throw new Error('materials: ' + m);
});

await step('waste splits landfill from recycling, and the summary averages the parts', async () => {
  await waste('Old tyres', 5, 'Recycle or compost');
  await waste('Broken chains', 5, 'Landfill or incineration');
  await page.goto(B + 'app/compare'); await page.waitForTimeout(900);
  const w = await page.getByTestId('compare-waste').innerText();
  if (!w.includes('50% circular')) throw new Error(w.replace(/\n/g, ' | '));
  const s = await page.getByTestId('compare-share').innerText();
  if (s.trim() !== '35%') throw new Error('summary ' + s);
  // The weakest part (income, 20%) is the next step.
  if (!(await page.getByTestId('compare-next').innerText()).toLowerCase().includes('income')) throw new Error('next step is not income');
});

await step('loops the records show are ticked; proof comes from the owner\'s records', async () => {
  const used = await page.getByTestId('compare-loops').locator('li[data-used="true"]').allInnerTexts();
  const joined = used.join(' | ');
  if (!joined.includes('Repair') || !joined.includes('Recycle or compost') || joined.includes('Resell')) throw new Error(joined);
  // Average sale: the $20 repair against the $80 one-off sale.
  const sale = await page.getByTestId('proof-sale-text').innerText();
  if (!sale.includes('$60 less')) throw new Error('sale: ' + sale);
  // All sales are in one month, so there are not yet two months to compare.
  if (!(await page.getByTestId('proof-months').innerText()).includes('After two months with sales')) throw new Error('months comparison shown too early');
  if (await page.getByText('What research shows').count()) throw new Error('research section still shown');
  await page.screenshot({ path: SP + '/compare.png', fullPage: true });
});

await step('no console errors', async () => {
  if (errors.length) throw new Error(errors.join(' ; '));
});
await browser.close();
