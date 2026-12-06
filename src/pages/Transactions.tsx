import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Download, Plus, Receipt, Recycle, Search, Upload } from 'lucide-react';
import { ImportModal } from './transactions/ImportModal';
import { useStore } from '../store/AppStore';
import { IS_EMBEDDED } from '../env';
import { useSimulatedLoad } from '../lib/hooks';
import { fmtDate, fmtInt, fmtMoney, fmtMoney2, startOfToday, toISO } from '../lib/format';
import { t as tr, tk, useT } from '../i18n';
import { FINANCING_CATEGORIES } from '../lib/metrics';
import { CIRCULAR_INCOME_CATEGORIES } from '../lib/score';
import { RevenueChart } from './dashboard/RevenueChart';
import { Badge, Card, EmptyState, Field, Modal, PageHeader, Segmented, TableSkeleton, Term } from '../components/ui';
import type { Transaction } from '../types';

const INFLOW_CATS = [tk('Product sale'), tk('Service sale'), tk('Repair service'), tk('Resale / second-hand'), tk('Rental'), tk('Take-back / refurbish'), tk('Recycling service'), tk('Other income'), tk('Grant'), tk('Loan')];
const OUTFLOW_CATS = [tk('Materials'), tk('Logistics'), tk('Payroll'), tk('Rent & utilities'), tk('Marketing'), tk('Packaging'), tk('Inventory purchase'), tk('Contractors'), tk('Other expense')];
const PAGE = 15;

function AddTransactionModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const { products, customers, addTransaction, addCustomer } = useStore();
  const [type, setType] = useState<'inflow' | 'outflow'>('inflow');
  // Service businesses may have no products: their first sale is a service.
  const firstSale = products.length ? 'Product sale' : 'Service sale';
  const [category, setCategory] = useState(firstSale);
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [quantity, setQuantity] = useState(1);
  const [amount, setAmount] = useState(0);
  const [customerId, setCustomerId] = useState('');
  const [newCustomer, setNewCustomer] = useState('');
  const [date, setDate] = useState(toISO(startOfToday()));
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState(false);

  const isSale = type === 'inflow' && category === 'Product sale';
  const product = products.find((p) => p.id === productId);
  useEffect(() => {
    if (isSale && product) setAmount(+(product.price * quantity).toFixed(2));
  }, [isSale, product, quantity]);
  useEffect(() => {
    setCategory(type === 'inflow' ? firstSale : 'Materials');
  }, [type, firstSale]);
  useEffect(() => {
    if (open) {
      setTouched(false);
      setQuantity(1);
      setNewCustomer('');
      setNote('');
    }
  }, [open]);

  const err = amount <= 0 ? t('Amount must be greater than 0') : isSale && !productId ? t('Select a product') : isSale && product && quantity > product.stockOnHand ? t('Only {n} in stock', { n: product.stockOnHand }) : null;

  const submit = () => {
    setTouched(true);
    if (err) return;
    let cid = customerId || undefined;
    if (customerId === '__new' && newCustomer.trim()) cid = addCustomer({ name: newCustomer.trim(), email: `${newCustomer.trim().toLowerCase().replace(/\s+/g, '.')}@example.com`, city: '—' });
    else if (customerId === '__new') cid = undefined;
    const txn: Omit<Transaction, 'id'> = { type, category, amount, date, ...(isSale ? { productId, quantity, customerId: cid } : {}), ...(!isSale && note.trim() ? { note: note.trim() } : {}) };
    addTransaction(txn);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('Add transaction')}
      sub={t('A sale of a product also lowers your stock and updates your circularity score.')}
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>
            {t('Cancel')}
          </button>
          <button className="btn-primary" onClick={submit}>
            {t('Save')}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <Segmented
          value={type}
          onChange={setType}
          options={[
            { value: 'inflow', label: t('Income') },
            { value: 'outflow', label: t('Expense') },
          ]}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={t('Category')}
            hint={type === 'inflow' && CIRCULAR_INCOME_CATEGORIES.has(category) ? t('This counts as circular revenue and raises your circularity score.') : type === 'inflow' && FINANCING_CATEGORIES.has(category) ? t('Loans and grants add to your cash, but they are not revenue.') : undefined}
          >
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {(type === 'inflow' ? INFLOW_CATS : OUTFLOW_CATS).map((c) => (
                <option key={c} value={c}>
                  {t(c)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('Date')}>
            <input type="date" className="input" value={date} max={toISO(startOfToday())} onChange={(e) => setDate(e.target.value)} />
          </Field>
          {isSale && (
            <>
              <Field label={t('Product')} className="sm:col-span-2">
                <select className="input" value={productId} onChange={(e) => setProductId(e.target.value)}>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {fmtMoney2(p.price)} · {t('{n} in stock', { n: p.stockOnHand })}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t('Quantity')} error={touched && product && quantity > product.stockOnHand ? t('Only {n} in stock', { n: product.stockOnHand }) : null}>
                <input type="number" min={1} className="input" value={quantity} onChange={(e) => setQuantity(Math.max(1, +e.target.value))} />
              </Field>
              <Field label={t('Customer')}>
                <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                  <option value="">{t('Walk-in / anonymous')}</option>
                  <option value="__new">+ {t('New customer…')}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
              {customerId === '__new' && (
                <Field label={t('New customer name')} className="sm:col-span-2">
                  <input className="input" value={newCustomer} onChange={(e) => setNewCustomer(e.target.value)} placeholder={t('Full name')} />
                </Field>
              )}
            </>
          )}
          {!isSale && (
            <Field label={category === 'Contractors' ? t('Paid to (contractor name)') : t('Note (optional)')} hint={category === 'Contractors' ? t('Used to prepare 1099-NEC forms in Forms & taxes.') : undefined} className="sm:col-span-2">
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          )}
          <Field label={t('Amount ($)')} error={touched && amount <= 0 ? t('Amount must be greater than 0') : null} hint={isSale ? t('Auto-filled from price × quantity') : undefined} className="sm:col-span-2">
            <input type="number" min={0} step="0.01" className={clsx('input', touched && amount <= 0 && 'input-error')} value={amount || ''} onChange={(e) => setAmount(+e.target.value)} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

export default function Transactions() {
  const t = useT();
  const { transactions, products, customers, pnl30 } = useStore();
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState<false | 'transactions' | 'sales'>(false);
  const [type, setType] = useState<'all' | 'inflow' | 'outflow'>('all');
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const ready = useSimulatedLoad('transactions');

  useEffect(() => {
    const n = params.get('new');
    if (n === 'txn' || n === 'import') {
      if (n === 'txn') setAdding(true);
      else setImporting('transactions');
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const productName = useMemo(() => new Map(products.map((p) => [p.id, p.name])), [products]);
  const customerName = useMemo(() => new Map(customers.map((c) => [c.id, c.name])), [customers]);
  const cats = useMemo(() => ['All', ...new Set(transactions.map((x) => x.category))], [transactions]);

  const rows = useMemo(() => {
    const s = q.toLowerCase();
    return transactions
      .filter((x) => (type === 'all' || x.type === type) && (cat === 'All' || x.category === cat))
      .filter((x) => !s || `${x.category} ${tr(x.category)} ${x.note ?? ''} ${x.productId ? productName.get(x.productId) : ''} ${x.customerId ? customerName.get(x.customerId) : ''}`.toLowerCase().includes(s))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [transactions, type, cat, q, productName, customerName]);
  useEffect(() => setPage(0), [type, cat, q]);


  const exportCsv = () => {
    const header = 'id,date,type,category,amount,product,quantity,customer\n';
    const body = rows.map((x) => [x.id, x.date, x.type, x.category, x.amount, x.productId ? productName.get(x.productId) : '', x.quantity ?? '', x.customerId ? customerName.get(x.customerId) : ''].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([header + body], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tokuma-transactions.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const slice = rows.slice(page * PAGE, page * PAGE + PAGE);

  return (
    <>
      <PageHeader
        title={t('Revenue & expenses')}
        sub={t('Record every sale and expense. Tokuma uses them for your profit & loss, reports and circularity score.')}
        actions={
          <>
            <button className="btn-secondary" onClick={() => setImporting('sales')}>
              <Upload className="h-4 w-4" /> {t('Import sales')}
            </button>
            <button className="btn-primary" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" /> {t('Record a sale or expense')}
            </button>
          </>
        }
      />
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: t('Revenue (30 days)'), value: fmtMoney(pnl30.incomeTotal), icon: ArrowDownLeft, explain: t('Sales of products and services in the last 30 days. Loans and grants are not included.') },
          { label: t('Expenses (30 days)'), value: fmtMoney(pnl30.expenseTotal), icon: ArrowUpRight, explain: t('Costs of running the business in the last 30 days.') },
          { label: t('Profit (30 days)'), value: fmtMoney(pnl30.profit), icon: Receipt, explain: t('Revenue minus expenses. Above zero means the business was profitable.') },
          { label: t('Repair, resale & rental (30 days)'), value: fmtMoney(pnl30.circularIncome), icon: Recycle, explain: t('Revenue from repairs, resale, rental and take-back. It counts toward your circularity score.') },
        ].map((k) => (
          <Card key={k.label} className="p-4">
            <p className="muted flex items-center gap-1.5 text-xs">
              <k.icon className="h-3.5 w-3.5 shrink-0" /> <Term label={k.label}>{k.explain}</Term>
            </p>
            <p className="num mt-1 text-2xl">{k.value}</p>
          </Card>
        ))}
      </div>
      <div className="mb-5">
        <RevenueChart onImportSales={() => setImporting('sales')} />
      </div>
      {!ready ? (
        <TableSkeleton rows={10} cols={6} />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 px-5 py-4">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input className="input ps-9" placeholder={t('Search product, customer, note…')} value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Segmented value={type} onChange={setType} options={[{ value: 'all', label: t('All') }, { value: 'inflow', label: t('Revenue') }, { value: 'outflow', label: t('Expenses') }]} />
            <select className="input w-auto" value={cat} onChange={(e) => setCat(e.target.value)}>
              {cats.map((c) => (
                <option key={c} value={c}>
                  {t(c)}
                </option>
              ))}
            </select>
            <span className="muted ms-auto text-xs tabular-nums">{t('{count} transactions', { count: rows.length })}</span>
            {/* Less common file tools sit with the list instead of in the page header. */}
            <button className="btn-ghost btn-sm" onClick={() => setImporting('transactions')}>
              <Upload className="h-3.5 w-3.5" /> {t('Import CSV / Excel')}
            </button>
            {!IS_EMBEDDED && (
              <button className="btn-ghost btn-sm" onClick={exportCsv}>
                <Download className="h-3.5 w-3.5" /> {t('Export CSV')}
              </button>
            )}
          </div>
          {rows.length === 0 ? (
            <EmptyState
              icon={<Receipt className="h-6 w-6" />}
              title={transactions.length ? t('No transactions match') : t('Nothing recorded yet')}
              body={transactions.length ? t('Adjust the filters or log a new transaction.') : t('Log sales and expenses one at a time, or import them from a CSV or Excel file.')}
              action={
                <div className="flex gap-2">
                  <button className="btn-secondary btn-sm" onClick={() => setImporting('transactions')}>
                    <Upload className="h-3.5 w-3.5" /> {t('Import file')}
                  </button>
                  <button className="btn-primary btn-sm" onClick={() => setAdding(true)}>
                    {t('Add transaction')}
                  </button>
                </div>
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50/60 dark:bg-white/[0.02]">
                    <tr>
                      <th className="th">{t('Date')}</th>
                      <th className="th">{t('Description')}</th>
                      <th className="th">{t('Category')}</th>
                      <th className="th">{t('Customer')}</th>
                      <th className="th text-end">{t('Amount')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {slice.map((x) => (
                      <tr key={x.id} className="tr">
                        <td className="td text-gray-500">{fmtDate(x.date)}</td>
                        <td className="td">
                          <div className="flex items-center gap-2.5">
                            <span className={clsx('flex h-7 w-7 items-center justify-center rounded-lg', x.type === 'inflow' ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300' : 'bg-gray-100 text-gray-500 dark:bg-white/5')}>
                              {x.type === 'inflow' ? <ArrowDownLeft className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                            </span>
                            <span>
                              <span className="font-medium">{x.productId ? productName.get(x.productId) ?? t('Archived product') : x.note ?? t(x.category)}</span>
                              {x.quantity && <span className="muted"> × {x.quantity}</span>}
                            </span>
                          </div>
                        </td>
                        <td className="td">
                          <Badge tone={x.type === 'inflow' ? 'green' : 'gray'}>{t(x.category)}</Badge>
                        </td>
                        <td className="td text-gray-600 dark:text-gray-300">{x.customerId ? customerName.get(x.customerId) : <span className="text-gray-400">—</span>}</td>
                        <td className={clsx('td text-end font-semibold tabular-nums', x.type === 'inflow' && 'text-brand-700 dark:text-brand-400')}>
                          <span dir="ltr">
                            {x.type === 'inflow' ? '+' : '−'}
                            {fmtMoney2(x.amount)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between border-t border-gray-100 px-5 py-3 text-sm dark:border-white/5">
                <span className="muted text-xs tabular-nums">
                  {t('{from}–{to} of {total}', { from: page * PAGE + 1, to: Math.min(rows.length, (page + 1) * PAGE), total: fmtInt(rows.length) })}
                </span>
                <div className="flex items-center gap-1">
                  <button className="icon-btn h-8 w-8" disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label={t('Previous page')}>
                    <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" />
                  </button>
                  <span className="px-2 text-xs tabular-nums">
                    {page + 1} / {pages}
                  </span>
                  <button className="icon-btn h-8 w-8" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} aria-label={t('Next page')}>
                    <ChevronRight className="h-4 w-4 rtl:-scale-x-100" />
                  </button>
                </div>
              </div>
            </>
          )}
        </Card>
      )}
      <AddTransactionModal open={adding} onClose={() => setAdding(false)} />
      <ImportModal open={!!importing} mode={importing || 'transactions'} onClose={() => setImporting(false)} />
    </>
  );
}
