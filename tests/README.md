# Browser tests

These tests open the real app in a headless Chromium browser (Playwright), click through it like a user, and check what appears on screen. Screenshots are saved to `tests/e2e/output/` (ignored by git).

## Main suites (no account needed)

```bash
npm install
npm run test:e2e            # builds the app, serves it on port 4173, runs every suite
npm run test:e2e -- --no-build   # reuse the last build
```

| Suite | What it checks |
| --- | --- |
| `fresh` | A brand-new visitor: landing page, onboarding, empty pages, first supplier, product and sale |
| `inputs` | Adding products, materials, suppliers and sales; form validation |
| `import` | Importing product lists from Shopify, Etsy and Square exports |
| `sales-import` | Importing sales history from CSV and Excel; charts update |
| `nav` | The menu is one flat list of eight pages; sub-pages light up their parent; Funding has its own item; Reports links to Share a report; old links forward to new pages |
| `share` | Funding readiness adds up and moves with data; lender report preview and toggles; the link opens read-only in a browser with no account or data; impact report has no financial figures and fits a phone; broken or edited links are handled safely |
| `docread` | Reading materials from documents is optional and closed by default; a text invoice gives the right materials, types and weights; the review step skips unticked rows and divides weights per product; PDF and photo (OCR) invoices are read; unsupported files get a clear message; Spanish labels and material names; fits a phone; no request leaves the site |
| `services` | A service business: the business is described in free text; no product step; the setup checklist asks for a sale and waste; a first sale is a service sale; product-only score parts say “not used”; funding readiness doesn’t ask for products; Settings takes free-text business type and materials |
| `compare` | Linear vs circular page: in the menu, starts empty; income splits one-off sales from repair income; waste splits landfill from recycling; the summary averages the parts and names the weakest as the next step; loops the records show are ticked; proof comes from the records: average circular vs one-off sale, and more vs less circular months once there are two months of sales |
| `forms` | Forms & taxes: in the menu; Schedule C draft puts income and expenses on the right lines and downloads as CSV; 1099-NEC flags contractors over the limit; quarterly set-aside follows the chosen rate; deadlines and form guide link to IRS pages |
| `reports` | The circularity score's five pillars and geometric mean (including waste and product life), profit on the dashboard, goals, explanation buttons (hover, Escape, tap on a phone), profit & loss, balance sheet, cash flow, break-even, lessons |
| `i18n` | All six languages: every text is translated, Arabic is right-to-left, no page overflows |
| `profile` | Editing your profile and photo from the top-right menu and from Settings |
| `education` | The learning program: diagnostic timer and the 9/12 pre-test rule, lessons and knowledge checks, checkpoints, deliverables, milestones, scores and investor matching staying locked until their numbers are set, resetting progress |

Example data lives in `tests/e2e/fixtures/`.

## Accounts suite (`cloud-e2e`)

Checks sign-up, saving to the database, support-access consent, the admin page and sign-out against a fake Supabase server, so no real project is needed:

```bash
node tests/e2e/mock-supabase.mjs &      # fake Supabase on port 54321
VITE_SUPABASE_URL=http://127.0.0.1:54321 VITE_SUPABASE_ANON_KEY=test npx vite build --outDir /tmp/dist-cloud
npx vite preview --outDir /tmp/dist-cloud --port 4180 --strictPort &
node tests/e2e/cloud-e2e.mjs
```

Restart the fake server before each run so it starts empty.
