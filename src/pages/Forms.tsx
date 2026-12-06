import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { CalendarClock, Download, ExternalLink, FileText, Users } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { fmtMoney, fmtShortDate, startOfToday } from '../lib/format';
import { contractors, downloadCsv, estimateTax, nec1099Threshold, scheduleC, upcomingDeadlines, type DeadlineKey, type ScheduleCLine } from '../lib/forms';
import { useLang, useT } from '../i18n';
import { Badge, Card, EmptyState, PageHeader, Segmented, StatCard, Term } from '../components/ui';
import { IS_EMBEDDED } from '../env';

const IRS = {
  scheduleC: 'https://www.irs.gov/forms-pubs/about-schedule-c-form-1040',
  es: 'https://www.irs.gov/forms-pubs/about-form-1040-es',
  se: 'https://www.irs.gov/forms-pubs/about-schedule-se-form-1040',
  w9: 'https://www.irs.gov/forms-pubs/about-form-w-9',
  nec: 'https://www.irs.gov/forms-pubs/about-form-1099-nec',
  iris: 'https://www.irs.gov/filing/e-file-information-returns-with-iris',
  f4562: 'https://www.irs.gov/forms-pubs/about-form-4562',
  f941: 'https://www.irs.gov/forms-pubs/about-form-941',
  calendar: 'https://www.irs.gov/businesses/small-businesses-self-employed/first-quarter-tax-calendar',
};

function Official({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
      {children} <ExternalLink className="h-3.5 w-3.5" />
    </a>
  );
}

function SectionCard({ icon, title, sub, right, children, testId }: { icon: React.ReactNode; title: string; sub: string; right?: React.ReactNode; children: React.ReactNode; testId?: string }) {
  return (
    <Card className="overflow-hidden" data-testid={testId}>
      <div className="flex flex-col gap-3 border-b border-paper-200 px-6 py-5 sm:flex-row sm:items-start sm:justify-between dark:border-white/5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-paper-100 text-gray-800 dark:bg-white/5 dark:text-gray-200">{icon}</span>
          <div>
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="muted mt-0.5 text-sm">{sub}</p>
          </div>
        </div>
        {right && <div className="flex shrink-0 flex-wrap gap-2">{right}</div>}
      </div>
      {children}
    </Card>
  );
}

export default function Forms() {
  const t = useT();
  useLang();
  const { transactions } = useStore();
  const today = startOfToday();
  const thisYear = today.getFullYear();
  const [year, setYear] = useState<string>(String(thisYear));
  const y = Number(year);
  const [rate, setRate] = useState('0.12');

  const sc = useMemo(() => scheduleC(transactions, y), [transactions, y]);
  const scNow = useMemo(() => scheduleC(transactions, thisYear), [transactions, thisYear]);
  const dayOfYear = Math.floor((today.getTime() - new Date(thisYear, 0, 1).getTime()) / 864e5) + 1;
  const daysInYear = new Date(thisYear, 1, 29).getMonth() === 1 ? 366 : 365;
  const est = estimateTax(scNow.netProfit, dayOfYear, daysInYear, Number(rate));
  const people = useMemo(() => contractors(transactions, y, t('Name not recorded')), [transactions, y, t]);
  const deadlines = upcomingDeadlines(today);
  const limit = nec1099Threshold(y);

  const deadlineText: Record<DeadlineKey, { form: string; what: string; href: string }> = {
    'est-q4': { form: 'Form 1040-ES', what: t('Last estimated tax payment for last year'), href: IRS.es },
    nec: { form: 'Form 1099-NEC', what: t('Send 1099-NEC forms to contractors and the IRS'), href: IRS.nec },
    return: { form: 'Schedule C · Form 1040', what: t('Yearly tax return with your business profit'), href: IRS.scheduleC },
    'est-q1': { form: 'Form 1040-ES', what: t('First estimated tax payment'), href: IRS.es },
    'est-q2': { form: 'Form 1040-ES', what: t('Second estimated tax payment'), href: IRS.es },
    'est-q3': { form: 'Form 1040-ES', what: t('Third estimated tax payment'), href: IRS.es },
  };

  const exportScheduleC = () =>
    downloadCsv(`schedule-c-draft-${y}.csv`, [
      ['Line', 'Description', 'Amount (USD)', 'From categories'],
      ['1', 'Gross receipts or sales', sc.grossReceipts.toFixed(2), 'All income except loans and grants'],
      ...sc.cogsLines.map((l) => [`Part III ${l.line}`, l.label, l.amount.toFixed(2), l.categories.join('; ')]),
      ['4', 'Cost of goods sold (before stock changes)', sc.cogs.toFixed(2), ''],
      ['7', 'Gross income', sc.grossProfit.toFixed(2), ''],
      ...sc.expenseLines.map((l) => [l.line, l.label, l.amount.toFixed(2), l.categories.join('; ')]),
      ['28', 'Total expenses', sc.totalExpenses.toFixed(2), ''],
      ['31', 'Net profit or (loss)', sc.netProfit.toFixed(2), ''],
    ]);
  const export1099 = () =>
    downloadCsv(`1099-nec-contractors-${y}.csv`, [
      ['Recipient name', 'Nonemployee compensation (box 1)', 'Payments', 'Over the reporting limit', 'Recipient TIN (from their W-9)', 'Recipient address (from their W-9)'],
      ...people.map((c) => [c.name, c.paid.toFixed(2), c.payments, c.needs1099 ? 'Yes' : 'No', '', '']),
    ]);

  const LineRow = ({ l, bold }: { l: Pick<ScheduleCLine, 'line' | 'label' | 'amount'> & { categories?: string[] }; bold?: boolean }) => (
    <tr className={clsx('border-t border-paper-200 dark:border-white/5', bold && 'bg-paper-50 font-semibold dark:bg-white/[0.02]')}>
      <td className="whitespace-nowrap px-6 py-3 text-xs font-semibold text-gray-500">{l.line}</td>
      <td className="px-2 py-3 text-sm">
        {t(l.label)}
        {l.categories && l.categories.length > 0 && <span className="muted block text-xs">{l.categories.map((c) => t(c)).join(', ')}</span>}
      </td>
      <td className="whitespace-nowrap px-6 py-3 text-end text-sm tabular-nums">{fmtMoney(l.amount)}</td>
    </tr>
  );

  const guide: { form: string; what: string; who: string; when: string; href: string }[] = [
    { form: 'Schedule C', what: t('Your business profit or loss for the year'), who: t('Sole owners and single-member LLCs'), when: t('Every year, with your tax return (April 15)'), href: IRS.scheduleC },
    { form: 'Form 1040-ES', what: t('Tax paid during the year, because no one withholds it for you'), who: t('Owners who expect to owe $1,000 or more'), when: t('Four times a year: April, June, September, January'), href: IRS.es },
    { form: 'Schedule SE', what: t('Social Security and Medicare tax on your profit'), who: t('Owners with $400 or more of profit'), when: t('Every year, with Schedule C'), href: IRS.se },
    { form: 'Form W-9', what: t('A contractor’s name, address and tax number'), who: t('Anyone who pays a contractor'), when: t('Once, before you pay a new contractor'), href: IRS.w9 },
    { form: 'Form 1099-NEC', what: t('What you paid each contractor in the year'), who: t('Businesses that paid a contractor above the reporting limit'), when: t('By January 31 (free filing through IRS IRIS)'), href: IRS.nec },
    { form: 'Form 4562', what: t('Deductions for equipment, tools and vehicles you bought'), who: t('Anyone who bought equipment for the business'), when: t('Every year you buy equipment'), href: IRS.f4562 },
    { form: 'Form 941 · W-2', what: t('Payroll taxes and wage statements for staff'), who: t('Businesses with employees'), when: t('Every quarter (941) and every January (W-2)'), href: IRS.f941 },
    { form: t('Sales tax return'), what: t('Sales tax you collected from customers'), who: t('Sellers in states with sales tax'), when: t('Monthly, quarterly or yearly, set by your state'), href: 'https://www.irs.gov/businesses/small-businesses-self-employed/state-links-1' },
  ];

  return (
    <div className="animate-page-in">
      <PageHeader
        title={t('Forms & taxes')}
        sub={t('Drafts of the tax forms small businesses file most, filled from your records. Check them with a tax professional before you file.')}
        actions={
          <Segmented
            value={year}
            onChange={setYear}
            options={[
              { value: String(thisYear), label: String(thisYear) },
              { value: String(thisYear - 1), label: String(thisYear - 1) },
            ]}
          />
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
          testId="forms-next"
          label={t('Next deadline')}
          value={deadlines[0] ? fmtShortDate(deadlines[0].date) : '—'}
          note={deadlines[0] ? `${deadlineText[deadlines[0].key].form} · ${deadlineText[deadlines[0].key].what}` : undefined}
        />
        <StatCard testId="forms-profit" label={t('Business profit in {year}', { year: thisYear })} value={fmtMoney(scNow.netProfit)} note={t('Schedule C, line 31 (draft)')} />
        <StatCard
          testId="forms-setaside"
          label={<Term label={t('Set aside each quarter')}>{t('A rough estimate of self-employment tax plus income tax at the rate you choose below, for the whole year, split into four payments.')}</Term>}
          value={fmtMoney(est.perQuarter)}
          note={t('Estimate for Form 1040-ES')}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <SectionCard icon={<CalendarClock className="h-5 w-5" />} title={t('Upcoming deadlines')} sub={t('Federal dates for a sole owner. Your state may add its own.')} testId="forms-deadlines">
          <ul className="divide-y divide-paper-200 dark:divide-white/5">
            {deadlines.map((d) => {
              const x = deadlineText[d.key];
              return (
                <li key={`${d.key}-${d.taxYear}`} className="flex items-center gap-4 px-6 py-4">
                  <p className="w-20 shrink-0 rounded-xl bg-paper-100 px-2 py-2 text-center text-sm font-bold tabular-nums dark:bg-white/5">{fmtShortDate(d.date)}</p>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{x.form}</p>
                    <p className="muted text-sm">
                      {x.what}
                      {d.key === 'nec' || d.key === 'return' ? ` · ${t('Tax year {year}', { year: d.taxYear })}` : ''}
                    </p>
                  </div>
                  <a href={x.href} target="_blank" rel="noreferrer" className="icon-btn" aria-label={t('Official form')}>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </li>
              );
            })}
          </ul>
          <p className="muted border-t border-paper-200 px-6 py-3 text-xs dark:border-white/5">
            {t('Dates that fall on a weekend move to the next weekday.')} <Official href={IRS.calendar}>{t('IRS tax calendar')}</Official>
          </p>
        </SectionCard>

        <SectionCard
          icon={<FileText className="h-5 w-5" />}
          title={t('Schedule C draft · {year}', { year: y })}
          sub={t('Your income and expenses, placed on the lines of the form.')}
          testId="forms-schedule-c"
          right={
            <>
              {!IS_EMBEDDED && sc.count > 0 && (
                <button className="btn-secondary btn-sm" onClick={exportScheduleC}>
                  <Download className="h-3.5 w-3.5" /> {t('Download draft')}
                </button>
              )}
              <a href={IRS.scheduleC} target="_blank" rel="noreferrer" className="btn-secondary btn-sm">
                <ExternalLink className="h-3.5 w-3.5" /> {t('Official form')}
              </a>
            </>
          }
        >
          {sc.count === 0 ? (
            <EmptyState
              icon={<FileText className="h-6 w-6" />}
              title={t('No records for {year} yet', { year: y })}
              body={t('Record your sales and expenses and the draft fills itself in.')}
              action={
                <Link to="/app/money?new=txn" className="btn-primary">
                  {t('Record a sale or expense')}
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="th ps-6">{t('Line')}</th>
                    <th className="th px-2">{t('What it is')}</th>
                    <th className="th pe-6 text-end">{t('Amount')}</th>
                  </tr>
                </thead>
                <tbody>
                  <LineRow l={{ line: '1', label: t('Gross receipts or sales'), amount: sc.grossReceipts }} />
                  {sc.cogsLines.map((l) => (
                    <LineRow key={l.line + l.label} l={{ ...l, line: `III · ${l.line}` }} />
                  ))}
                  <LineRow l={{ line: '4', label: t('Cost of goods sold'), amount: sc.cogs }} />
                  <LineRow l={{ line: '7', label: t('Gross income'), amount: sc.grossProfit }} bold />
                  {sc.expenseLines.map((l) => (
                    <LineRow key={l.line + l.label} l={l} />
                  ))}
                  <LineRow l={{ line: '28', label: t('Total expenses'), amount: sc.totalExpenses }} />
                  <LineRow l={{ line: '31', label: t('Net profit or loss'), amount: sc.netProfit }} bold />
                </tbody>
              </table>
              <p className="muted border-t border-paper-200 px-6 py-3 text-xs dark:border-white/5">{t('Cost of goods sold leaves out changes in your stock; add your year-end stock count before filing.')}</p>
            </div>
          )}
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <SectionCard icon={<CalendarClock className="h-5 w-5" />} title={t('Quarterly tax set-aside')} sub={t('Owners pay tax during the year with Form 1040-ES. This estimates how much to save.')} testId="forms-estimate">
          <div className="space-y-4 px-6 py-5">
            <label className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span className="font-medium">{t('Your income tax rate')}</span>
              <select className="input w-auto" value={rate} onChange={(e) => setRate(e.target.value)} data-testid="forms-rate">
                {['0.10', '0.12', '0.22', '0.24'].map((r) => (
                  <option key={r} value={r}>
                    {Math.round(Number(r) * 100)}%
                  </option>
                ))}
              </select>
            </label>
            <dl className="divide-y divide-paper-200 rounded-xl border border-paper-200 text-sm dark:divide-white/5 dark:border-white/5">
              {[
                [t('Profit so far in {year}', { year: thisYear }), est.profitSoFar],
                [t('Profit for the whole year, at this pace'), est.projectedProfit],
                [t('Self-employment tax (15.3% of 92.35% of profit)'), est.selfEmploymentTax],
                [t('Income tax at {rate}', { rate: `${Math.round(Number(rate) * 100)}%` }), est.incomeTax],
                [t('Total for the year'), est.total],
              ].map(([k, v], i) => (
                <div key={i} className={clsx('flex justify-between gap-3 px-4 py-2.5', i === 4 && 'font-semibold')}>
                  <dt>{k}</dt>
                  <dd className="tabular-nums">{fmtMoney(v as number)}</dd>
                </div>
              ))}
            </dl>
            <p className="muted text-xs">{t('A rough guide, not tax advice. It ignores other income, deductions, credits and state tax.')}</p>
            <Official href={IRS.es}>{t('Form 1040-ES on IRS.gov')}</Official>
          </div>
        </SectionCard>

        <SectionCard
          icon={<Users className="h-5 w-5" />}
          title={t('Contractors and 1099-NEC')}
          sub={t('Who you paid in {year}, and who needs a 1099-NEC (paid {amount} or more).', { year: y, amount: fmtMoney(limit) })}
          testId="forms-1099"
          right={
            !IS_EMBEDDED && people.length > 0 ? (
              <button className="btn-secondary btn-sm" onClick={export1099}>
                <Download className="h-3.5 w-3.5" /> {t('Download for IRIS')}
              </button>
            ) : undefined
          }
        >
          {people.length === 0 ? (
            <p className="muted px-6 py-6 text-sm">{t('No contractor payments in {year}. Record them as an expense with the category “Contractors” and the person’s name.', { year: y })}</p>
          ) : (
            <ul className="divide-y divide-paper-200 dark:divide-white/5">
              {people.map((c) => (
                <li key={c.name} className="flex items-center justify-between gap-3 px-6 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{c.name}</p>
                    <p className="muted text-xs">{t('{count} payments', { count: c.payments })}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums">{fmtMoney(c.paid)}</span>
                    {c.needs1099 ? <Badge tone="amber">{t('Needs 1099-NEC')}</Badge> : <Badge tone="gray">{t('Below the limit')}</Badge>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="muted border-t border-paper-200 px-6 py-3 text-xs dark:border-white/5">
            {t('Ask each contractor for a W-9 before paying them. File 1099s free with the IRS IRIS portal.')} <Official href={IRS.iris}>IRIS</Official>
          </p>
        </SectionCard>
      </div>

      <section className="mt-12">
        <p className="eyebrow">{t('Guide')}</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight">{t('Forms small businesses file most')}</h2>
        <p className="muted mt-1 text-[15px]">{t('What each one is, who needs it and when. Links go to the official IRS page.')}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" data-testid="forms-guide">
          {guide.map((g) => (
            <Card key={g.form} className="flex flex-col p-5">
              <p className="text-lg font-bold">{g.form}</p>
              <p className="mt-1 text-sm">{g.what}</p>
              <dl className="mt-3 space-y-1 text-xs">
                <div>
                  <dt className="inline font-semibold">{t('Who')}: </dt>
                  <dd className="muted inline">{g.who}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold">{t('When')}: </dt>
                  <dd className="muted inline">{g.when}</dd>
                </div>
              </dl>
              <div className="mt-auto pt-4">
                <Official href={g.href}>{t('Official page')}</Official>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
