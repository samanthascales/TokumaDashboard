import { useCallback, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { AlertTriangle, Bell, ChevronRight, UserPen, BriefcaseBusiness, Check, ChevronDown, CloudCheck, CloudOff, Landmark, Loader2, LogOut, Menu, Moon, Search, Settings, Sparkles, Store, Sun, Truck } from 'lucide-react';
import { useStore } from '../../store/AppStore';
import { useCloud } from '../../store/CloudProvider';
import { useOnClickOutside } from '../../lib/hooks';
import { fmtRelative } from '../../lib/format';
import { Avatar } from '../ui';
import type { AppNotification } from '../../types';
import { tk, useT } from '../../i18n';
import { LanguageMenu } from './LanguageMenu';
import { allPages, openProfile } from './nav';

const notifIcon: Record<AppNotification['kind'], typeof Bell> = {
  stock: AlertTriangle,
  funding: Landmark,
  supplier: Truck,
  insight: Sparkles,
  system: Check,
};

function Notifications() {
  const t = useT();
  const { notifications, markAllRead, markRead, prefs } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useOnClickOutside(ref, close, open);
  const navigate = useNavigate();
  const visible = notifications.filter(
    (n) => (n.kind !== 'stock' || prefs.lowStock) && (n.kind !== 'funding' || prefs.funding) && (n.kind !== 'supplier' || prefs.supplier) && (n.kind !== 'insight' || prefs.insights),
  );
  const unread = visible.filter((n) => !n.read).length;
  return (
    <div className="relative" ref={ref}>
      <button className="icon-btn relative" onClick={() => setOpen((o) => !o)} aria-label={t('Notifications ({count} unread)', { count: unread })}>
        <Bell className="h-[18px] w-[18px]" />
        {unread > 0 && (
          <span className="absolute end-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-semibold text-white ring-2 ring-white dark:ring-ink-950">{unread}</span>
        )}
      </button>
      {open && (
        <div className="absolute end-0 top-11 z-50 w-[22rem] max-w-[calc(100vw-2rem)] animate-pop-in overflow-hidden rounded-xl border border-gray-200 bg-white shadow-pop dark:border-white/10 dark:bg-ink-850">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-white/5">
            <p className="text-sm font-semibold">{t('Notifications')}</p>
            <button className="text-xs font-medium text-brand-600 hover:underline disabled:opacity-40 dark:text-brand-400" onClick={markAllRead} disabled={!unread}>
              {t('Mark all read')}
            </button>
          </div>
          <ul className="scrollbar-thin max-h-96 overflow-y-auto">
            {visible.length === 0 && <li className="muted px-4 py-10 text-center text-sm">{t("You're all caught up.")}</li>}
            {visible.map((n) => {
              const Icon = notifIcon[n.kind];
              return (
                <li key={n.id}>
                  <button
                    className="flex w-full gap-3 px-4 py-3 text-start transition hover:bg-gray-50 dark:hover:bg-white/[0.03]"
                    onClick={() => {
                      markRead(n.id);
                      setOpen(false);
                      if (n.to) navigate(n.to);
                    }}
                  >
                    <span className={clsx('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', n.kind === 'stock' ? 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400' : 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300')}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={clsx('truncate text-sm', n.read ? 'font-medium text-gray-700 dark:text-gray-300' : 'font-semibold')}>{n.title}</span>
                        {!n.read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />}
                      </span>
                      <span className="muted mt-0.5 line-clamp-2 block text-xs">{n.body}</span>
                      <span className="mt-1 block text-[11px] text-gray-400">{fmtRelative(n.date)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function RoleSwitcher() {
  const t = useT();
  const { role, setRole, profile } = useStore();
  const cloud = useCloud();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useOnClickOutside(ref, close, open);
  const navigate = useNavigate();
  const choose = (r: 'business' | 'investor') => {
    setRole(r);
    setOpen(false);
    navigate(r === 'investor' ? '/app/investor' : '/app');
  };
  return (
    <div className="relative" ref={ref}>
      <button className="flex items-center gap-2 rounded-lg py-1 ps-1 pe-2 transition hover:bg-gray-100 dark:hover:bg-white/5" onClick={() => setOpen((o) => !o)}>
        <Avatar name={profile.ownerName || t('You')} src={profile.avatar} />
        <span className="hidden text-start leading-tight md:block">
          <span className="block text-[13px] font-medium">{profile.ownerName || t('Your account')}</span>
          <span className="block text-[11px] text-gray-500 dark:text-gray-400">{role === 'investor' ? t('Investor') : t('Business')}</span>
        </span>
        <ChevronDown className="hidden h-4 w-4 text-gray-400 md:block" />
      </button>
      {open && (
        <div className="absolute end-0 top-12 z-50 w-64 animate-pop-in overflow-hidden rounded-xl border border-gray-200 bg-white p-1.5 shadow-pop dark:border-white/10 dark:bg-ink-850">
          <button
            onClick={() => {
              setOpen(false);
              openProfile();
            }}
            className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-start transition hover:bg-gray-50 dark:hover:bg-white/5"
          >
            <Avatar name={profile.ownerName || t('You')} src={profile.avatar} className="h-10 w-10 text-sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{profile.ownerName || t('Your account')}</span>
              <span className="muted block truncate text-xs">{profile.role || profile.email || cloud.user?.email || t('Add your name and photo')}</span>
            </span>
          </button>
          <button
            onClick={() => {
              setOpen(false);
              openProfile();
            }}
            className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm hover:bg-gray-50 dark:hover:bg-white/5"
          >
            <UserPen className="h-4 w-4 text-gray-500" /> {t('Edit profile')}
          </button>
          <div className="my-1.5 h-px bg-gray-100 dark:bg-white/5" />
          <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">{t('Switch portal')}</p>
          {(
            [
              ['business', Store, tk('Business'), tk('Run operations & track circularity')],
              ['investor', BriefcaseBusiness, tk('Investor'), tk('Review impact & funding readiness')],
            ] as const
          ).map(([r, Icon, label, sub]) => (
            <button key={r} onClick={() => choose(r)} className={clsx('flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-start transition hover:bg-gray-50 dark:hover:bg-white/5', role === r && 'bg-gray-50 dark:bg-white/5')}>
              <Icon className="mt-0.5 h-4 w-4 text-gray-500" />
              <span className="flex-1">
                <span className="block text-sm font-medium">{t(label)}</span>
                <span className="muted block text-xs">{t(sub)}</span>
              </span>
              {role === r && <Check className="mt-0.5 h-4 w-4 text-brand-600 dark:text-brand-400" />}
            </button>
          ))}
          <div className="my-1.5 h-px bg-gray-100 dark:bg-white/5" />
          <button onClick={() => { setOpen(false); navigate('/app/settings'); }} className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm hover:bg-gray-50 dark:hover:bg-white/5">
            <Settings className="h-4 w-4 text-gray-500" /> {t('Settings')}
          </button>
          {cloud.user?.email && <p className="truncate px-2.5 pb-1 text-xs text-gray-400">{t('Signed in as {email}', { email: cloud.user.email })}</p>}
          <button
            onClick={async () => {
              setOpen(false);
              if (cloud.enabled) await cloud.signOut();
              navigate('/');
            }}
            className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm hover:bg-gray-50 dark:hover:bg-white/5"
          >
            <LogOut className="h-4 w-4 text-gray-500" /> {t('Sign out')}
          </button>
        </div>
      )}
    </div>
  );
}

/** Save state for accounts stored in the database. Hidden in local mode. */
function SyncStatus() {
  const t = useT();
  const cloud = useCloud();
  if (!cloud.enabled || !cloud.dataReady || cloud.supportView) return null;
  if (cloud.status === 'error')
    return (
      <button className="me-1 inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-300" title={cloud.saveError ?? undefined} onClick={cloud.retrySave}>
        <CloudOff className="h-3.5 w-3.5" /> {t('Not saved — retry')}
      </button>
    );
  return (
    <span className="me-1 hidden items-center gap-1.5 text-xs text-gray-400 sm:inline-flex" aria-live="polite">
      {cloud.status === 'saving' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CloudCheck className="h-3.5 w-3.5" />}
      {cloud.status === 'saving' ? t('Saving…') : t('Saved')}
    </span>
  );
}

export function Topbar({ onMenu, onSearch }: { onMenu: () => void; onSearch: () => void }) {
  const t = useT();
  const { theme, setThemePref, profile } = useStore();
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
  const loc = useLocation();
  // The page you're on, for the breadcrumb: the longest menu path that matches.
  const page = [...allPages].filter((p) => loc.pathname === p.to || loc.pathname.startsWith(p.to + '/')).sort((a, b) => b.to.length - a.to.length)[0];
  return (
    <header className="sticky top-0 z-30 flex h-[72px] items-center gap-3 border-b border-paper-300 bg-paper-100/85 px-4 backdrop-blur-md dark:border-white/5 dark:bg-ink-950/80 sm:px-6 lg:px-10">
      <button className="icon-btn lg:hidden" onClick={onMenu} aria-label={t('Open menu')}>
        <Menu className="h-5 w-5" />
      </button>
      <nav aria-label={t('You are here')} className="hidden min-w-0 items-center gap-2 text-sm xl:flex" data-testid="breadcrumb">
        <span className="truncate text-gray-500">{profile.businessName || t('Your business')}</span>
        {page && (
          <>
            <ChevronRight className="h-4 w-4 shrink-0 text-gray-400 rtl:-scale-x-100" />
            <span className="truncate font-semibold text-gray-950 dark:text-gray-100">{t(page.label)}</span>
          </>
        )}
      </nav>
      <button
        onClick={onSearch}
        className="flex h-10 min-w-0 max-w-sm flex-1 items-center gap-2 rounded-xl border border-paper-300 bg-white px-3 text-sm text-gray-400 transition hover:border-paper-400 xl:ms-6 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/20"
      >
        <Search className="h-4 w-4" />
        <span className="flex-1 truncate text-start">{t('Search products, suppliers, pages…')}</span>
        <kbd className="hidden rounded border border-gray-200 bg-white px-1.5 py-0.5 font-sans text-[11px] font-medium text-gray-500 dark:border-white/10 dark:bg-white/5 dark:text-gray-400 sm:inline">{isMac ? '⌘' : 'Ctrl'} K</kbd>
      </button>
      <div className="ms-auto flex shrink-0 items-center gap-1">
        <SyncStatus />
        <button className="icon-btn hidden sm:inline-flex" onClick={() => setThemePref(theme === 'dark' ? 'light' : 'dark')} aria-label={t('Toggle theme')}>
          {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </button>
        <LanguageMenu compact />
        <Notifications />
        <div className="mx-1 h-6 w-px bg-gray-200 dark:bg-white/10" />
        <RoleSwitcher />
      </div>
    </header>
  );
}
