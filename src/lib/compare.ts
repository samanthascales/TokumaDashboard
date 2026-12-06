import type { Product, Transaction, WasteEntry } from '../types';
import { buildLedger, circularityFrom, FINANCING_CATEGORIES, totalsFor, type Window } from './metrics';
import { CIRCULAR_INCOME_CATEGORIES } from './score';

/** One part of the business split into a linear share and a circular share. null = nothing recorded. */
export interface Split {
  linear: number;
  circular: number;
}

export type LoopKey = 'repair' | 'resale' | 'rental' | 'takeback' | 'recycle' | 'recoveredInput';

export interface Comparison {
  /** Income: one-off sales (linear) vs repair, resale, rental, take-back and recycling income (circular). */
  income: Split | null;
  /** Materials in what was sold, by weight: new (linear) vs recycled, reused or renewable (circular). */
  materials: Split | null;
  /** Waste and returns, by weight: landfill, incineration and energy recovery (linear) vs reuse, repair, refurbish, recycle, compost (circular). */
  waste: Split | null;
  /** Circular share (0–100) averaged over the parts that have data; null when none do. */
  circularShare: number | null;
  /** Which circular loops the business already uses in the window. */
  loops: Record<LoopKey, boolean>;
}

/** Routes that lose the material: it leaves the economy (landfill, burning) or only its energy is kept. */
const LINEAR_ROUTES = new Set(['Landfill or incineration', 'Energy recovery']);

const inWindow = (iso: string, w: Window) => {
  const d = new Date(iso + 'T00:00:00');
  return d >= w.from && d <= w.to;
};

const split = (linear: number, circular: number): Split | null => (linear + circular > 0 ? { linear, circular } : null);
export const circularPct = (s: Split) => (100 * s.circular) / (s.linear + s.circular);

/** Compares how much of the business ran on a linear model and how much on a circular one, from its own records. */
export function compareModels(transactions: Transaction[], products: Product[], waste: WasteEntry[], w: Window): Comparison {
  let linInc = 0;
  let circInc = 0;
  const cats = new Set<string>();
  for (const t of transactions) {
    if (t.type !== 'inflow' || FINANCING_CATEGORIES.has(t.category) || !inWindow(t.date, w)) continue;
    if (CIRCULAR_INCOME_CATEGORIES.has(t.category)) {
      circInc += t.amount;
      cats.add(t.category);
    } else linInc += t.amount;
  }

  const circ = circularityFrom(products, totalsFor(buildLedger(transactions), w).units);
  const materials = circ.hasData ? split(circ.virginKg, circ.circularKg) : null;

  const ws = waste.filter((x) => inWindow(x.date, w));
  const routes = new Set(ws.map((x) => x.route));
  const wasteSplit = split(
    ws.filter((x) => LINEAR_ROUTES.has(x.route)).reduce((s, x) => s + x.kg, 0),
    ws.filter((x) => !LINEAR_ROUTES.has(x.route)).reduce((s, x) => s + x.kg, 0),
  );

  const income = split(linInc, circInc);
  const parts = [income, materials, wasteSplit].filter((s): s is Split => s !== null);
  return {
    income,
    materials,
    waste: wasteSplit,
    circularShare: parts.length ? parts.reduce((s, p) => s + circularPct(p), 0) / parts.length : null,
    loops: {
      repair: cats.has('Repair service') || routes.has('Reuse or repair'),
      resale: cats.has('Resale / second-hand'),
      rental: cats.has('Rental'),
      takeback: cats.has('Take-back / refurbish') || routes.has('Refurbish or remanufacture'),
      recycle: cats.has('Recycling service') || routes.has('Recycle or compost'),
      recoveredInput: circ.circularKg > 0,
    },
  };
}
