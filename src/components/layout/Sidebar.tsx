import { Fragment, useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import clsx from 'clsx';
import { ChevronDown, Sparkles, X } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { adminNavItem, businessNav, investorNav, type NavItem } from './nav';
import { useCloud } from '../../store/CloudProvider';
import { AnimatedNumber } from '../ui';
import { useT } from '../../i18n';
import { levelName } from '../ScoreBits';

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <div className={clsx('flex items-center gap-2.5', className)}>
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill={light ? '#fff' : '#111312'} />
        <path d="M16 7a9 9 0 1 0 9 9h-4a5 5 0 1 1-5-5z" fill={light ? '#111312' : '#fff'} />
      </svg>
      <span className={clsx('text-[15px] font-extrabold uppercase tracking-[0.22em]', light ? 'text-white' : '')}>Tokuma</span>
    </div>
  );
}

const OPEN_KEY = 'tokuma-nav-open';

function readOpenGroups(): string[] {
  try {
    return JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

function Item({ item, onNavigate, depth = 0 }: { item: NavItem; onNavigate?: () => void; depth?: number }) {
  const t = useT();
  const loc = useLocation();
  const inGroup = !!item.children && (loc.pathname === item.to || item.children.some((c) => loc.pathname.startsWith(c.to)));
  const childActive = item.children?.some((c) => loc.pathname.startsWith(c.to));
  // Groups (Products, Supply Chain) collapse; they open when you're on one of their pages
  // and remember whether you left them open.
  const [open, setOpen] = useState(() => inGroup || readOpenGroups().includes(item.to));
  useEffect(() => {
    if (inGroup) setOpen(true);
  }, [inGroup]);
  const toggle = () => {
    setOpen((o) => {
      const next = !o;
      try {
        const groups = new Set(readOpenGroups());
        if (next) groups.add(item.to);
        else groups.delete(item.to);
        localStorage.setItem(OPEN_KEY, JSON.stringify([...groups]));
      } catch {
        /* ignore */
      }
      return next;
    });
  };
  const Icon = item.icon;
  return (
    <li className="relative">
      <NavLink
        to={item.to}
        end={item.end}
        onClick={onNavigate}
        className={({ isActive }) =>
          clsx(
            'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150',
            depth ? 'ms-5 py-1.5 ps-4' : '',
            item.children && 'pe-9',
            isActive
              ? 'bg-white font-semibold text-gray-950 shadow-[0_1px_2px_rgba(20,20,15,0.06)] dark:bg-white/[0.08] dark:text-white'
              : childActive
                ? 'text-gray-900 dark:text-gray-200'
                : 'text-gray-700 hover:bg-white/70 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-white/[0.04] dark:hover:text-gray-100',
          )
        }
      >
        {({ isActive }) => (
          <>
            {isActive && <span className="absolute -start-3 top-1/2 h-7 w-[3px] -translate-y-1/2 rounded-e bg-gray-950 dark:bg-brand-400" />}
            <Icon className={clsx('h-[18px] w-[18px] shrink-0', isActive ? 'text-gray-950 dark:text-brand-300' : 'text-gray-500 group-hover:text-gray-800 dark:group-hover:text-gray-300')} />
            <span className="flex-1 truncate">{t(item.label)}</span>
            {item.badge === 'new' && <span className="rounded bg-brand-500/15 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-brand-300">{t('New')}</span>}
          </>
        )}
      </NavLink>
      {item.children && (
        <>
          <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            aria-label={open ? t('Collapse {name}', { name: t(item.label) }) : t('Expand {name}', { name: t(item.label) })}
            className="absolute end-1.5 top-1 flex h-7 w-7 items-center justify-center rounded-md text-gray-500 transition hover:bg-white hover:text-gray-900 dark:hover:bg-white/[0.06] dark:hover:text-gray-200"
          >
            <ChevronDown className={clsx('h-4 w-4 transition-transform duration-200', !open && '-rotate-90 rtl:rotate-90')} />
          </button>
          <div className={clsx('grid transition-[grid-template-rows] duration-200 ease-out', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
            <ul
              className="relative space-y-0.5 overflow-hidden before:absolute before:bottom-2 before:start-[1.35rem] before:top-1 before:w-px before:bg-paper-300 dark:before:bg-white/10"
              // Keeps collapsed links out of Tab order and screen readers (React 18 types lack `inert`).
              {...({ inert: open ? undefined : '' } as object)}
            >
              <li className="h-0.5" aria-hidden />
              {item.children.map((c) => (
                <Item key={c.to} item={c} onNavigate={onNavigate} depth={depth + 1} />
              ))}
            </ul>
          </div>
        </>
      )}
    </li>
  );
}

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const { role, score, profile } = useStore();
  const { isAdmin } = useCloud();
  const base = role === 'investor' ? investorNav : businessNav;
  const nav = isAdmin ? [...base, adminNavItem] : base;
  return (
    <>
      <div className={clsx('fixed inset-0 z-40 bg-black/40 transition-opacity lg:hidden', open ? 'opacity-100' : 'pointer-events-none opacity-0')} onClick={onClose} />
      <aside
        className={clsx(
          'fixed inset-y-0 start-0 z-50 flex w-64 flex-col border-e border-paper-300 bg-paper-50 transition-transform duration-200 lg:translate-x-0 dark:border-white/5 dark:bg-ink-950',
          open ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full lg:rtl:translate-x-0',
        )}
      >
        <div className="flex h-[72px] items-center justify-between px-5">
          <Logo className="dark:hidden" />
          <Logo light className="hidden dark:flex" />
          <button className="rounded-md p-1 text-gray-500 hover:text-gray-900 dark:hover:text-white lg:hidden" onClick={onClose} aria-label={t('Close menu')}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="mx-3 mb-4 flex items-center gap-3 rounded-2xl border border-paper-300 bg-white p-3 dark:border-white/5 dark:bg-white/[0.04]">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-paper-200 text-sm font-bold text-gray-700 dark:bg-white/10 dark:text-gray-200">
            {(profile.businessName || 'T')
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase())
              .join('')}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-gray-950 dark:text-gray-100">{profile.businessName || t('Your business')}</p>
            <p className="truncate text-xs text-gray-500">{role === 'investor' ? t('Investor view') : t('Business workspace')}</p>
          </div>
        </div>
        <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-4">
          <ul className="space-y-0.5">
            {nav.map((n, i) => (
              <Fragment key={n.to}>
                {n.section && (
                  <li role="presentation" className={clsx('px-3 pb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-gray-500', i > 0 && 'pt-5')}>
                    {t(n.section)}
                  </li>
                )}
                <Item item={n} onNavigate={onClose} />
              </Fragment>
            ))}
          </ul>
        </nav>
        <NavLink to="/app/circularity" onClick={onClose} className="m-3 block rounded-2xl border border-paper-300 bg-white p-4 transition hover:border-paper-400 dark:border-white/5 dark:bg-white/[0.04]">
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-700 dark:text-brand-300">
            <Sparkles className="h-3.5 w-3.5" /> {t('Circularity score')}
          </div>
          <p className="mt-1 flex items-baseline gap-1 text-gray-950 dark:text-white">
            <AnimatedNumber value={score.score} format={(n) => String(Math.round(n))} className="text-2xl font-bold" />
            {score.score !== null && <span className="text-xs text-gray-400">/ 100</span>}
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper-200 dark:bg-white/10">
            <div className="h-full rounded-full bg-brand-600 dark:bg-brand-400 transition-all duration-700" style={{ width: `${score.score ?? 0}%` }} />
          </div>
          <p className="mt-2 text-[11px] text-gray-500">{score.level ? `${levelName(score.level)} · ${t('Last 30 days')}` : t('Log sales of products to calculate')}</p>
        </NavLink>
      </aside>
    </>
  );
}
