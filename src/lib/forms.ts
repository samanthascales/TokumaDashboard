import type { Transaction } from '../types';
import { FINANCING_CATEGORIES } from './metrics';
import { tk } from '../i18n';

/**
 * Drafts of common US small-business tax forms, built from the owner's own records.
 * Everything here is a draft or an estimate for the owner and their tax professional
 * to check; nothing is filed.
 */

export interface ScheduleCLine {
  /** The line on Schedule C (Form 1040), e.g. "8" or "27a". Part III lines feed line 4. */
  line: string;
  label: string;
  amount: number;
  categories: string[];
}

/** Where each expense category goes on Schedule C. Unknown categories go to line 27a, other expenses. */
const EXPENSE_LINE: Record<string, { line: string; label: string }> = {
  Marketing: { line: '8', label: tk('Advertising') },
  Contractors: { line: '11', label: tk('Contract labor') },
  'Rent & utilities': { line: '20b', label: tk('Rent of business property (split out utilities for line 25)') },
  Payroll: { line: '26', label: tk('Wages') },
  Logistics: { line: '27a', label: tk('Other expenses (shipping and delivery)') },
  'Other expense': { line: '27a', label: tk('Other expenses') },
};
/** Costs of what was sold: Schedule C Part III, which totals on line 4. */
const COGS_LINE: Record<string, { line: string; label: string }> = {
  'Inventory purchase': { line: '36', label: tk('Purchases') },
  Materials: { line: '38', label: tk('Materials and supplies') },
  Packaging: { line: '38', label: tk('Materials and supplies') },
};

export interface ScheduleCDraft {
  grossReceipts: number;
  cogsLines: ScheduleCLine[];
  cogs: number;
  grossProfit: number;
  expenseLines: ScheduleCLine[];
  totalExpenses: number;
  netProfit: number;
  /** Number of transactions used. */
  count: number;
}

const yearOf = (iso: string) => Number(iso.slice(0, 4));

function addTo(lines: ScheduleCLine[], line: string, label: string, category: string, amount: number) {
  const key = `${line}|${label}`;
  let l = lines.find((x) => `${x.line}|${x.label}` === key);
  if (!l) lines.push((l = { line, label, amount: 0, categories: [] }));
  l.amount += amount;
  if (!l.categories.includes(category)) l.categories.push(category);
}

const lineOrder = (a: ScheduleCLine, b: ScheduleCLine) => parseFloat(a.line) - parseFloat(b.line) || a.line.localeCompare(b.line);

/** A draft Schedule C for a calendar year. Cost of goods sold leaves out stock changes, which the owner adds from a year-end count. */
export function scheduleC(transactions: Transaction[], year: number): ScheduleCDraft {
  let grossReceipts = 0;
  let count = 0;
  const cogsLines: ScheduleCLine[] = [];
  const expenseLines: ScheduleCLine[] = [];
  for (const t of transactions) {
    if (yearOf(t.date) !== year) continue;
    if (t.type === 'inflow') {
      if (FINANCING_CATEGORIES.has(t.category)) continue;
      grossReceipts += t.amount;
      count++;
      continue;
    }
    count++;
    const cogs = COGS_LINE[t.category];
    if (cogs) addTo(cogsLines, cogs.line, cogs.label, t.category, t.amount);
    else {
      const e = EXPENSE_LINE[t.category] ?? EXPENSE_LINE['Other expense']!;
      addTo(expenseLines, e.line, e.label, t.category, t.amount);
    }
  }
  cogsLines.sort(lineOrder);
  expenseLines.sort(lineOrder);
  const cogs = cogsLines.reduce((s, l) => s + l.amount, 0);
  const totalExpenses = expenseLines.reduce((s, l) => s + l.amount, 0);
  return { grossReceipts, cogsLines, cogs, grossProfit: grossReceipts - cogs, expenseLines, totalExpenses, netProfit: grossReceipts - cogs - totalExpenses, count };
}

export interface TaxEstimate {
  /** Profit so far this year, and projected over the whole year. */
  profitSoFar: number;
  projectedProfit: number;
  selfEmploymentTax: number;
  incomeTax: number;
  total: number;
  perQuarter: number;
}

/** Self-employment tax: 15.3% on 92.35% of net profit (below the Social Security wage limit). */
export const SE_RATE = 0.153;
export const SE_BASE = 0.9235;

/**
 * A rough yearly tax estimate for a sole owner, to plan quarterly payments (Form 1040-ES).
 * Income tax uses one flat rate the owner picks, applied after deducting half the self-employment tax.
 */
export function estimateTax(profitSoFar: number, dayOfYear: number, daysInYear: number, incomeRate: number): TaxEstimate {
  const projectedProfit = dayOfYear > 0 ? (profitSoFar / dayOfYear) * daysInYear : 0;
  const base = Math.max(0, projectedProfit);
  const selfEmploymentTax = base * SE_BASE * SE_RATE;
  const incomeTax = Math.max(0, base - selfEmploymentTax / 2) * incomeRate;
  const total = selfEmploymentTax + incomeTax;
  return { profitSoFar, projectedProfit, selfEmploymentTax, incomeTax, total, perQuarter: total / 4 };
}

export interface ContractorTotal {
  name: string;
  paid: number;
  payments: number;
  needs1099: boolean;
}

/** The 1099-NEC reporting threshold: $600 for payments through 2025, $2,000 from 2026 under the 2025 tax law. */
export const nec1099Threshold = (year: number) => (year >= 2026 ? 2000 : 600);

/** Contractor payments in a year, by payee (the note on each "Contractors" expense). */
export function contractors(transactions: Transaction[], year: number, unnamed: string): ContractorTotal[] {
  const by = new Map<string, ContractorTotal>();
  for (const t of transactions) {
    if (t.type !== 'outflow' || t.category !== 'Contractors' || yearOf(t.date) !== year) continue;
    const name = t.note?.trim() || unnamed;
    const c = by.get(name) ?? { name, paid: 0, payments: 0, needs1099: false };
    c.paid += t.amount;
    c.payments++;
    by.set(name, c);
  }
  const limit = nec1099Threshold(year);
  return [...by.values()].map((c) => ({ ...c, needs1099: c.paid >= limit })).sort((a, b) => b.paid - a.paid);
}

export type DeadlineKey = 'est-q4' | 'nec' | 'return' | 'est-q1' | 'est-q2' | 'est-q3';

export interface Deadline {
  key: DeadlineKey;
  date: Date;
  /** Tax year the deadline belongs to. */
  taxYear: number;
}

/** Moves a date that falls on a weekend to the next Monday, as the IRS does. (Holidays are not handled.) */
function nextBusinessDay(d: Date) {
  const day = d.getDay();
  if (day === 6) d.setDate(d.getDate() + 2);
  if (day === 0) d.setDate(d.getDate() + 1);
  return d;
}

/** The next federal deadlines for a sole owner, from today. */
export function upcomingDeadlines(today: Date, n = 4): Deadline[] {
  const out: Deadline[] = [];
  for (const y of [today.getFullYear(), today.getFullYear() + 1]) {
    const mk = (m: number, d: number) => nextBusinessDay(new Date(y, m, d));
    out.push(
      { key: 'est-q4', date: mk(0, 15), taxYear: y - 1 },
      { key: 'nec', date: mk(0, 31), taxYear: y - 1 },
      { key: 'return', date: mk(3, 15), taxYear: y - 1 },
      { key: 'est-q1', date: mk(3, 15), taxYear: y },
      { key: 'est-q2', date: mk(5, 15), taxYear: y },
      { key: 'est-q3', date: mk(8, 15), taxYear: y },
    );
  }
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return out.filter((d) => d.date >= start).sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, n);
}

const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
export const toCsv = (rows: (string | number)[][]) => rows.map((r) => r.map(cell).join(',')).join('\n');

export function downloadCsv(name: string, rows: (string | number)[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
