import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
// Forms & taxes: Schedule C draft, quarterly set-aside, 1099-NEC helper, deadlines and the form guide.
// The app must be running at BASE_URL (see tests/README.md).
const SP = process.env.TEST_OUT ?? new URL('./output', import.meta.url).pathname;
mkdirSync(SP, { recursive: true });
const B = process.env.BASE_URL ?? 'http://localhost:4173/#/';
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('CERT')) errors.push(m.text()); });
const step = async (name, fn) => { try { await fn(); console.log('OK  ', name); } catch (e) { console.log('FAIL', name, '—', e.message.split('\n')[0]); } };

const tx = async (expense, category, amount, note) => {
  await page.goto(B + 'app/money?new=txn'); await page.waitForTimeout(900);
  const d = page.getByRole('dialog');
  if (expense) await d.getByRole('tab', { name: 'Expense' }).click();
  await d.locator('label:has-text("Category") select').selectOption(category);
  if (note) await d.locator('label:has-text("Paid to") input').fill(note);
  await d.locator('label:has-text("Amount") input').fill(String(amount));
  await d.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Transaction logged').first().waitFor();
};

await step('set up a business and record a year of activity', async () => {
  await page.goto(B + 'onboarding'); await page.waitForTimeout(600);
  await page.getByPlaceholder('Your business name').fill('Fix It Bikes');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByPlaceholder('e.g. We repair bikes and sell used parts').fill('Bike repair shop');
  await page.getByRole('button', { name: /^Services/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /Look around first/ }).click();
  await page.getByText('Good', { exact: false }).first().waitFor();
  await tx(false, 'Service sale', 10000);
  await tx(true, 'Marketing', 100);
  await tx(true, 'Contractors', 2500, 'Sam Lee');
  await tx(true, 'Contractors', 300, 'Ana Ruiz');
});

await step('Forms & taxes is in the menu, under Run your business', async () => {
  await page.getByRole('link', { name: 'Forms & taxes' }).first().click();
  await page.getByRole('heading', { name: 'Forms & taxes', level: 1 }).waitFor();
  if (!(await page.getByText('Run your business', { exact: true }).first().isVisible())) throw new Error('no section label');
});

await step('Schedule C draft places income and expenses on the right lines', async () => {
  const sc = await page.getByTestId('forms-schedule-c').innerText();
  for (const want of ['Gross receipts or sales', '$10,000', 'Advertising', '$100', 'Contract labor', '$2,800', 'Net profit or loss', '$7,100']) if (!sc.includes(want)) throw new Error('missing ' + want + ' in ' + sc.replace(/\n/g, ' | '));
});

await step('the draft downloads as a CSV', async () => {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('forms-schedule-c').getByRole('button', { name: 'Download draft' }).click()]);
  const csv = readFileSync(await dl.path(), 'utf8');
  if (!csv.includes('"31","Net profit or (loss)","7100.00"')) throw new Error(csv.slice(0, 300));
});

await step('1099-NEC: only contractors over the limit need a form', async () => {
  const c = await page.getByTestId('forms-1099').innerText();
  const sam = c.split('\n').findIndex((l) => l.includes('Sam Lee'));
  if (sam < 0 || !c.includes('Needs 1099-NEC') || !c.includes('Below the limit')) throw new Error(c.replace(/\n/g, ' | '));
});

await step('quarterly set-aside follows the chosen tax rate', async () => {
  const before = await page.getByTestId('forms-setaside').innerText();
  if (/\$0\b/.test(before.split('\n')[1] ?? '')) throw new Error('nothing to set aside: ' + before);
  await page.getByTestId('forms-rate').selectOption('0.22');
  await page.waitForTimeout(300);
  const after = await page.getByTestId('forms-setaside').innerText();
  if (after === before) throw new Error('did not change');
});

await step('deadlines and the form guide link to official IRS pages', async () => {
  if ((await page.getByTestId('forms-deadlines').locator('li').count()) !== 4) throw new Error('expected 4 deadlines');
  const links = await page.getByTestId('forms-guide').locator('a').evaluateAll((as) => as.map((a) => a.href));
  if (links.length !== 8 || !links.every((h) => h.startsWith('https://www.irs.gov/'))) throw new Error(links.join(' '));
  await page.screenshot({ path: SP + '/forms.png', fullPage: true });
});

await step('no console errors', async () => {
  if (errors.length) throw new Error(errors.join(' ; '));
});
await browser.close();
