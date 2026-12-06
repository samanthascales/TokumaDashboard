import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowRight, Check, ChevronDown, Repeat } from 'lucide-react';
import { useStore } from '../store/AppStore';
import { fmtKg, fmtMoney, fmtPct } from '../lib/format';
import { lastNDays } from '../lib/metrics';
import { circularPct, compareModels, type LoopKey, type Split } from '../lib/compare';
import { useLang, useT } from '../i18n';
import { Card, CardHeader, EmptyState, PageHeader, Segmented, Term } from '../components/ui';

type Period = '30' | '90' | '365';
type PartKey = 'income' | 'materials' | 'waste';

/** A bar split into the linear part (grey) and the circular part (green). */
function SplitBar({ s, testId }: { s: Split; testId?: string }) {
  const pct = circularPct(s);
  return (
    <div className="flex h-3 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10" data-testid={testId} dir="ltr">
      <span className="h-full bg-brand-600 transition-all duration-700 dark:bg-brand-400" style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function Compare() {
  const t = useT();
  useLang();
  const { transactions, products, wasteLog, profile } = useStore();
  const [period, setPeriod] = useState<Period>('90');
  const [canvasOpen, setCanvasOpen] = useState(false);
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

  const loops: { key: LoopKey; label: string }[] = [
    { key: 'repair', label: t('Repair') },
    { key: 'resale', label: t('Resell') },
    { key: 'rental', label: t('Rent or share') },
    { key: 'takeback', label: t('Take back and refurbish') },
    { key: 'recycle', label: t('Recycle or compost') },
    { key: 'recoveredInput', label: t('Use recovered materials') },
  ];

  const canvas: [string, string, string][] = [
    [t('Customers'), t('People who buy new items'), t('Buyers of new, repaired and second-hand items, and people who bring old ones back')],
    [t('What you offer'), t('A new product or a one-time service'), t('Something that lasts, can be repaired, resold or returned')],
    [t('How you reach them'), t('Shop, market, online store'), t('The same, plus repair drop-off, resale listings and return points')],
    [t('Relationship'), t('One sale, then little contact'), t('Ongoing: repairs, trade-ins, refills, memberships')],
    [t('How you earn'), t('Selling each item once'), t('Sales plus repair fees, resale, rental and selling recovered material')],
    [t('What you need'), t('New raw materials and stock'), t('Recovered materials, repair skills, records of what you sold')],
    [t('What you do'), t('Buy, make, sell'), t('Design to last, repair, refurbish, collect and sort')],
    [t('Partners'), t('Suppliers and delivery'), t('Also repair shops, recyclers, collectors and resale platforms')],
    [t('Costs'), t('Materials, labour, waste disposal'), t('Often cheaper recovered materials, collection and repair work, less disposal')],
    [t('Take-back'), t('None: the product leaves for good'), t('How used products and offcuts come back to you')],
  ];

  return (
    <div className="animate-page-in">
      <PageHeader
        title={t('Linear vs circular')}
        sub={t('How much of your business works as “make, sell, throw away”, and how much keeps things in use.')}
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

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1" data-testid="compare-summary">
          <CardHeader title={<Term label={t('Your business today')}>{t('The average circular share of the parts below that have data.')}</Term>} />
          <div className="px-5 pb-5 pt-3">
            {cmp.circularShare === null ? (
              <EmptyState
                className="!py-6"
                icon={<Repeat className="h-6 w-6" />}
                title={t('Nothing to compare yet')}
                body={t('Record sales, products with materials, or waste, and this page shows which parts of your business are linear and which are circular.')}
              />
            ) : (
              <>
                <p className="text-4xl font-semibold tabular-nums" data-testid="compare-share">
                  {fmtPct(cmp.circularShare, 0)}
                </p>
                <p className="muted mt-1 text-sm">{t('circular · {pct} linear', { pct: fmtPct(100 - cmp.circularShare, 0) })}</p>
                <div className="mt-4">
                  <SplitBar s={{ linear: 100 - cmp.circularShare, circular: cmp.circularShare }} />
                </div>
                {weakest && circularPct(weakest.s!) < 100 && (
                  <div className="mt-5 rounded-xl bg-brand-50 p-4 dark:bg-brand-500/10" data-testid="compare-next">
                    <p className="text-sm font-semibold">{t('Your next step: {part}', { part: weakest.title.toLowerCase() })}</p>
                    <p className="muted mt-1 text-sm">{weakest.tip}</p>
                    <Link to={weakest.to} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
                      {t('Go there')} <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title={t('Where you are linear and where you are circular')} sub={t('Grey is linear. Green is circular.')} />
          <div className="divide-y divide-gray-100 px-5 pb-2 dark:divide-white/5">
            {parts.map((p) => (
              <div key={p.key} className="py-4" data-testid={`compare-${p.key}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-semibold">
                    <Term label={p.title}>{p.help}</Term>
                  </p>
                  {p.s && <span className="text-sm font-semibold tabular-nums">{t('{pct} circular', { pct: fmtPct(circularPct(p.s), 0) })}</span>}
                </div>
                {p.s ? (
                  <>
                    <div className="mt-2">
                      <SplitBar s={p.s} />
                    </div>
                    <div className="muted mt-1.5 flex justify-between gap-3 text-xs">
                      <span>
                        {p.linLabel}: <span className="font-semibold tabular-nums">{p.fmt(p.s.linear)}</span>
                      </span>
                      <span className="text-end">
                        {p.circLabel}: <span className="font-semibold tabular-nums">{p.fmt(p.s.circular)}</span>
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="muted mt-1 text-sm">
                    {p.empty}{' '}
                    {!(services && p.key === 'materials') && (
                      <Link to={p.to} className="font-semibold text-brand-700 hover:underline dark:text-brand-300">
                        {t('Go there')}
                      </Link>
                    )}
                  </p>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader title={t('The two models side by side')} sub={t('A ticked loop is one your records show you already use.')} />
        <div className="grid gap-4 px-5 pb-5 pt-4 md:grid-cols-2">
          <div className="rounded-xl border border-gray-200 p-4 dark:border-white/10">
            <p className="font-semibold">{t('Linear')}</p>
            <p className="muted text-sm">{t('Take, make, sell once, throw away. Income comes once per item, and waste is only a cost.')}</p>
            <ol className="mt-3 flex flex-wrap items-center gap-1.5 text-sm">
              {[t('New materials'), t('Make'), t('Sell once'), t('Use'), t('Waste')].map((s, i, a) => (
                <li key={s} className="flex items-center gap-1.5">
                  <span className={clsx('rounded-lg px-2.5 py-1', i === a.length - 1 ? 'bg-red-50 font-semibold text-red-700 dark:bg-red-500/10 dark:text-red-300' : 'bg-gray-100 dark:bg-white/5')}>{s}</span>
                  {i < a.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-gray-400 rtl:-scale-x-100" />}
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-xl border border-brand-200 p-4 dark:border-brand-500/30">
            <p className="font-semibold">{t('Circular')}</p>
            <p className="muted text-sm">{t('Products and materials come back and earn again. Each loop is a new income or a cheaper input.')}</p>
            <ul className="mt-3 grid gap-1.5 text-sm" data-testid="compare-loops">
              {loops.map((l) => (
                <li key={l.key} className={clsx('flex items-center gap-2 rounded-lg px-2.5 py-1.5', cmp.loops[l.key] ? 'bg-brand-50 font-semibold dark:bg-brand-500/10' : 'bg-gray-50 dark:bg-white/5')} data-used={cmp.loops[l.key]}>
                  {cmp.loops[l.key] ? <Check className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" /> : <span className="h-4 w-4 shrink-0 rounded-full border border-gray-300 dark:border-white/20" />}
                  <span>{l.label}</span>
                  {!cmp.loops[l.key] && <span className="muted ms-auto whitespace-nowrap text-xs font-normal">{t('Not yet')}</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Card>

      <Card className="mt-4">
        <button className="flex w-full items-center justify-between gap-3 px-5 py-4 text-start" onClick={() => setCanvasOpen(!canvasOpen)} aria-expanded={canvasOpen} data-testid="compare-canvas-toggle">
          <div>
            <h3 className="card-title">{t('Business model canvas: linear vs circular')}</h3>
            <p className="card-sub mt-0.5">{t('The parts of a business plan, and how each one changes in a circular business.')}</p>
          </div>
          <ChevronDown className={clsx('h-5 w-5 shrink-0 transition-transform', canvasOpen && 'rotate-180')} />
        </button>
        {canvasOpen && (
          <div className="overflow-x-auto px-5 pb-5" data-testid="compare-canvas">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="th">{t('Part')}</th>
                  <th className="th">{t('Linear')}</th>
                  <th className="th">{t('Circular')}</th>
                </tr>
              </thead>
              <tbody>
                {canvas.map(([part, lin, circ]) => (
                  <tr key={part} className="border-t border-gray-100 align-top dark:border-white/5">
                    <td className="py-2.5 pe-3 font-semibold">{part}</td>
                    <td className="muted py-2.5 pe-3">{lin}</td>
                    <td className="py-2.5">{circ}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
