import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowRight, Check, Repeat } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { fmtKg, fmtMoney, fmtPct, startOfToday } from '../lib/format';
import { lastNDays } from '../lib/metrics';
import { circularPct, compareModels, proofFromRecords, type LoopKey, type Split } from '../lib/compare';
import { useLang, useT } from '../i18n';
import { Card, EmptyState, PageHeader, Segmented, StatCard, Term } from '../components/ui';

type Period = '30' | '90' | '365';
type PartKey = 'income' | 'materials' | 'waste';

/** One side of a comparison row: the amount, its share and a bar. */
function Side({ amount, share, circular }: { amount: string; share: number; circular?: boolean }) {
  return (
    <div className={clsx('rounded-xl p-4', circular ? 'bg-brand-50 dark:bg-brand-500/10' : 'bg-paper-100 dark:bg-white/[0.03]')}>
      <p className={clsx('text-2xl font-bold tabular-nums tracking-tight', circular ? 'text-brand-800 dark:text-brand-200' : 'text-gray-900 dark:text-gray-100')}>{amount}</p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white dark:bg-white/10" dir="ltr">
        <span className={clsx('block h-full rounded-full transition-all duration-700', circular ? 'bg-brand-600 dark:bg-brand-400' : 'bg-gray-500')} style={{ width: `${share}%` }} />
      </div>
      <p className="muted mt-1.5 text-xs tabular-nums">{fmtPct(share, 0)}</p>
    </div>
  );
}

export default function Compare() {
  const t = useT();
  useLang();
  const { transactions, products, wasteLog, profile } = useStore();
  const [period, setPeriod] = useState<Period>('90');
  const cmp = useMemo(() => compareModels(transactions, products, wasteLog, lastNDays(Number(period))), [transactions, products, wasteLog, period]);
  const services = profile.offering === 'services';

  const parts: { key: PartKey; title: string; help: string; s: Split | null; fmt: (n: number) => string; linLabel: string; circLabel: string; empty: string; to: string; tip: string }[] = [
    {
      key: 'income',
      title: t('Income'),
      help: t('Linear income comes from selling something once. Circular income comes from repair, resale, rental, take-back or recycling.'),
      s: cmp.income,
      fmt: fmtMoney,
      linLabel: t('One-off sales'),
      circLabel: t('Repair, resale, rental, take-back'),
      empty: t('Record a sale to see this.'),
      to: '/app/money',
      tip: t('Add one circular service, such as repairs or buying back used items, and record it with its own category.'),
    },
    {
      key: 'materials',
      title: t('Materials you use'),
      help: t('The materials in what you sold, by weight. New materials are linear. Recycled, reused and certified renewable materials are circular.'),
      s: cmp.materials,
      fmt: fmtKg,
      linLabel: t('New materials'),
      circLabel: t('Recycled, reused, renewable'),
      empty: services ? t('Only for businesses that sell products.') : t('Add products with their materials and record sales to see this.'),
      to: '/app/circularity',
      tip: t('Switch one new material to a recycled or reused one. The Circularity page shows which switch helps most.'),
    },
    {
      key: 'waste',
      title: t('What leaves as waste'),
      help: t('Waste and returned items, by weight. Landfill, burning and energy recovery are linear: the material is lost. Reuse, repair, refurbishing, recycling and composting are circular.'),
      s: cmp.waste,
      fmt: fmtKg,
      linLabel: t('Thrown away or burned'),
      circLabel: t('Reused, repaired, recycled'),
      empty: t('Record your waste to see this.'),
      to: '/app/circularity?new=waste',
      tip: t('Find a reuse or recycling route for your biggest waste stream, and record where it goes.'),
    },
  ];
  const measured = parts.filter((p) => p.s);
  const weakest = measured.length ? measured.reduce((a, b) => (circularPct(a.s!) <= circularPct(b.s!) ? a : b)) : null;
  const keptKg = (cmp.materials?.circular ?? 0) + (cmp.waste?.circular ?? 0);

  const loops: { key: LoopKey; label: string }[] = [
    { key: 'repair', label: t('Repair') },
    { key: 'resale', label: t('Resell') },
    { key: 'rental', label: t('Rent or share') },
    { key: 'takeback', label: t('Take back and refurbish') },
    { key: 'recycle', label: t('Recycle or compost') },
    { key: 'recoveredInput', label: t('Use recovered materials') },
  ];

  const proof = useMemo(() => proofFromRecords(transactions, lastNDays(Number(period)), startOfToday()), [transactions, period]);
  const marginDiff = proof.months ? proof.months.more.margin - proof.months.less.margin : 0;

  return (
    <div className="animate-page-in">
      <PageHeader
        title={t('Linear vs circular')}
        sub={t('Your business in two columns: what runs as “make, sell, throw away”, and what keeps things in use.')}
        actions={
          <Segmented<Period>
            value={period}
            onChange={setPeriod}
            options={[
              { value: '30', label: t('30 days') },
              { value: '90', label: t('90 days') },
              { value: '365', label: t('12 months') },
            ]}
          />
        }
      />

      {cmp.circularShare === null ? (
        <Card>
          <EmptyState
            icon={<Repeat className="h-6 w-6" />}
            title={t('Nothing to compare yet')}
            body={t('Record sales, products with materials, or waste, and this page shows which parts of your business are linear and which are circular.')}
            action={
              <Link to="/app/money?new=txn" className="btn-primary">
                {t('Record a sale')}
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <StatCard
              testId="compare-summary"
              label={<Term label={t('Circular share of your business')}>{t('The average circular share of income, materials and waste, for the parts that have data.')}</Term>}
              value={<span data-testid="compare-share">{fmtPct(cmp.circularShare, 0)}</span>}
              note={t('{pct} linear', { pct: fmtPct(100 - cmp.circularShare, 0) })}
            />
            <StatCard label={t('Income from circular activities')} value={fmtMoney(cmp.income?.circular ?? 0)} note={cmp.income ? t('{pct} of your income', { pct: fmtPct(circularPct(cmp.income), 0) }) : undefined} />
            <StatCard label={t('Material kept in use')} value={fmtKg(keptKg)} note={t('Recovered material used, plus waste reused or recycled')} />
          </div>

          <Card className="mt-6 overflow-hidden">
            <div className="border-b border-paper-200 px-6 py-5 dark:border-white/5">
              <h2 className="text-lg font-semibold">{t('Your business in both models')}</h2>
              <p className="muted mt-1 text-sm">{t('The same records, split into what is linear and what is circular.')}</p>
            </div>
            <div className="hidden grid-cols-[1.1fr_1fr_1fr] gap-4 px-6 pt-5 md:grid">
              <span />
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-gray-500">{t('Linear')}</p>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-700 dark:text-brand-300">{t('Circular')}</p>
            </div>
            <div className="divide-y divide-paper-200 dark:divide-white/5">
              {parts.map((p) => (
                <div key={p.key} className="grid gap-4 px-6 py-5 md:grid-cols-[1.1fr_1fr_1fr] md:items-center" data-testid={`compare-${p.key}`}>
                  <div>
                    <p className="font-semibold">
                      <Term label={p.title}>{p.help}</Term>
                    </p>
                    {p.s ? (
                      <p className="mt-1 text-sm font-semibold text-brand-700 dark:text-brand-300">{t('{pct} circular', { pct: fmtPct(circularPct(p.s), 0) })}</p>
                    ) : (
                      <p className="muted mt-1 text-sm">
                        {p.empty}{' '}
                        {!(services && p.key === 'materials') && (
                          <Link to={p.to} className="font-semibold text-gray-950 underline-offset-2 hover:underline dark:text-white">
                            {t('Go there')}
                          </Link>
                        )}
                      </p>
                    )}
                  </div>
                  {p.s && (
                    <>
                      <div>
                        <p className="muted mb-1.5 text-xs">{p.linLabel}</p>
                        <Side amount={p.fmt(p.s.linear)} share={100 - circularPct(p.s)} />
                      </div>
                      <div>
                        <p className="mb-1.5 text-xs text-brand-700 dark:text-brand-300">{p.circLabel}</p>
                        <Side amount={p.fmt(p.s.circular)} share={circularPct(p.s)} circular />
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
            {weakest && circularPct(weakest.s!) < 100 && (
              <div className="flex flex-col gap-3 border-t border-paper-200 bg-paper-50 px-6 py-5 sm:flex-row sm:items-center sm:justify-between dark:border-white/5 dark:bg-white/[0.02]" data-testid="compare-next">
                <div>
                  <p className="text-sm font-semibold">{t('Your next step: {part}', { part: weakest.title.toLowerCase() })}</p>
                  <p className="muted mt-0.5 text-sm">{weakest.tip}</p>
                </div>
                <Link to={weakest.to} className="btn-primary shrink-0">
                  {t('Go there')} <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                </Link>
              </div>
            )}
          </Card>
        </>
      )}

      <section className="mt-12" data-testid="compare-proof">
        <p className="eyebrow">{t('Proof from your records')}</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight">{t('What your numbers show')}</h2>
        <p className="muted mt-1 text-[15px]">{t('Worked out only from what you record. The more you record, the stronger the proof.')}</p>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <Card className="p-6" data-testid="proof-months">
            <p className="font-semibold">
              <Term label={t('Profit margin: more circular months vs less circular months')}>
                {t('Your months with sales in the last 12 months, split in two: the half with the most circular income and the half with the least. Profit margin is the share of sales you kept as profit.')}
              </Term>
            </p>
            {proof.months ? (
              <>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-brand-50 p-4 dark:bg-brand-500/10">
                    <p className="text-xs font-semibold text-brand-700 dark:text-brand-300">{t('More circular months')}</p>
                    <p className="mt-2 text-3xl font-bold tabular-nums text-brand-800 dark:text-brand-200">{fmtPct(proof.months.more.margin, 0)}</p>
                    <p className="muted mt-1 text-xs">{t('{count} months · {pct} circular income', { count: proof.months.more.months, pct: fmtPct(proof.months.more.share, 0) })}</p>
                  </div>
                  <div className="rounded-xl bg-paper-100 p-4 dark:bg-white/[0.03]">
                    <p className="text-xs font-semibold text-gray-500">{t('Less circular months')}</p>
                    <p className="mt-2 text-3xl font-bold tabular-nums">{fmtPct(proof.months.less.margin, 0)}</p>
                    <p className="muted mt-1 text-xs">{t('{count} months · {pct} circular income', { count: proof.months.less.months, pct: fmtPct(proof.months.less.share, 0) })}</p>
                  </div>
                </div>
                <p className="mt-4 text-sm" data-testid="proof-months-text">
                  {Math.abs(marginDiff) < 0.5
                    ? t('Your profit margin was about the same in both.')
                    : marginDiff > 0
                      ? t('Your profit margin was {pts} points higher in your more circular months.', { pts: Math.round(marginDiff) })
                      : t('Your profit margin was {pts} points lower in your more circular months. New circular work can take time to pay back; keep recording to see the trend.', { pts: Math.round(-marginDiff) })}
                </p>
              </>
            ) : (
              <p className="muted mt-4 text-sm">{t('After two months with sales, this compares your more circular months with your less circular ones.')}</p>
            )}
          </Card>
          <Card className="p-6" data-testid="proof-sale">
            <p className="font-semibold">{t('Average sale: circular vs one-off')}</p>
            {proof.avgSale ? (
              <>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-brand-50 p-4 dark:bg-brand-500/10">
                    <p className="text-xs font-semibold text-brand-700 dark:text-brand-300">{t('Circular sale')}</p>
                    <p className="mt-2 text-3xl font-bold tabular-nums text-brand-800 dark:text-brand-200">{fmtMoney(proof.avgSale.circular)}</p>
                  </div>
                  <div className="rounded-xl bg-paper-100 p-4 dark:bg-white/[0.03]">
                    <p className="text-xs font-semibold text-gray-500">{t('One-off sale')}</p>
                    <p className="mt-2 text-3xl font-bold tabular-nums">{fmtMoney(proof.avgSale.linear)}</p>
                  </div>
                </div>
                <p className="mt-4 text-sm" data-testid="proof-sale-text">
                  {proof.avgSale.circular >= proof.avgSale.linear
                    ? t('Each circular sale brings in {amount} more than a one-off sale, on average.', { amount: fmtMoney(proof.avgSale.circular - proof.avgSale.linear) })
                    : t('Each circular sale brings in {amount} less than a one-off sale, on average, but it earns again from things that already exist.', { amount: fmtMoney(proof.avgSale.linear - proof.avgSale.circular) })}
                </p>
              </>
            ) : (
              <p className="muted mt-4 text-sm">{t('Record at least one one-off sale and one repair, resale, rental or take-back sale to compare them.')}</p>
            )}
          </Card>
        </div>
        <p className="muted mt-3 text-xs">{t('These compare your own months and sales. They show what happened in your business; other things can affect the results too.')}</p>
      </section>

      <Card className="mt-10 p-6">
        <h2 className="text-lg font-semibold">{t('Circular habits you already have')}</h2>
        <p className="muted mt-1 text-sm">{t('Ticked when your records show it in the selected period.')}</p>
        <ul className="mt-4 flex flex-wrap gap-2 text-sm" data-testid="compare-loops">
          {loops.map((l) => (
            <li
              key={l.key}
              data-used={cmp.loops[l.key]}
              className={clsx(
                'flex items-center gap-2 rounded-full border px-3.5 py-1.5',
                cmp.loops[l.key] ? 'border-brand-600 bg-brand-50 font-semibold text-brand-800 dark:border-brand-400 dark:bg-brand-500/10 dark:text-brand-200' : 'border-paper-300 text-gray-500 dark:border-white/10',
              )}
            >
              {cmp.loops[l.key] ? <Check className="h-4 w-4" /> : <span className="h-2 w-2 rounded-full bg-paper-400 dark:bg-white/20" />}
              {l.label}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
