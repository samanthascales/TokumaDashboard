import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowRight, Check, ExternalLink, Repeat } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { fmtKg, fmtMoney, fmtPct } from '../lib/format';
import { lastNDays } from '../lib/metrics';
import { circularPct, compareModels, type LoopKey, type Split } from '../lib/compare';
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

  const BOCCONI = 'https://www.unibocconi.it/en/news/circular-businesses-risk-less-and-reap-higher-returns';
  const GROWTH = 'https://www.mckinsey.com/capabilities/sustainability/our-insights/europes-circular-economy-opportunity';
  const bocconi = t('Bocconi University, Ellen MacArthur Foundation, Intesa Sanpaolo (2021), 222 European companies');
  const evidence: { value: string; label: string; source: string; href: string }[] = [
    { value: '0.04% vs 0.5%', label: t('Chance of defaulting on debt within a year: the most circular firms compared with the least circular'), source: bocconi, href: BOCCONI },
    { value: '0.22 vs −0.73', label: t('Return for the risk taken (Treynor ratio): the most circular firms compared with the least circular'), source: bocconi, href: BOCCONI },
    { value: '−32%', label: t('New material used in Europe by 2030 on a circular path, with up to €1.8 trillion a year in net benefits'), source: t('Ellen MacArthur Foundation, McKinsey, SUN: Growth Within (2015)'), href: GROWTH },
  ];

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

      <section className="mt-12">
        <p className="eyebrow">{t('Evidence')}</p>
        <h2 className="mt-2 text-2xl font-bold tracking-tight">{t('What research shows')}</h2>
        <p className="muted mt-1 text-[15px]">{t('Studies of companies find that circular businesses carry less risk and earn better returns for that risk.')}</p>
        <div className="mt-5 grid gap-4 md:grid-cols-3" data-testid="compare-evidence">
          {evidence.map((e) => (
            <Card key={e.value} className="flex flex-col p-6">
              <p className="text-3xl font-bold tracking-tight tabular-nums text-gray-950 dark:text-white" dir="ltr">
                {e.value}
              </p>
              <p className="mt-3 text-sm text-gray-700 dark:text-gray-300">{e.label}</p>
              <a href={e.href} target="_blank" rel="noreferrer" className="mt-auto inline-flex items-start gap-1.5 pt-4 text-xs font-medium text-brand-700 hover:underline dark:text-brand-300">
                <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {e.source}
              </a>
            </Card>
          ))}
        </div>
        <p className="muted mt-3 text-xs">{t('These studies cover larger companies. The numbers at the top of this page are the evidence for your own business.')}</p>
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
