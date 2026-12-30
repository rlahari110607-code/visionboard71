import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Calendar,
  Flame,
  Home,
  LayoutDashboard,
  LayoutGrid,
  Menu,
  Palette,
  Settings,
  Target,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { LanguageSelect, ThemeToggle } from './ui/Controls.tsx';

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, profile, unreadCount, t } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const navItems = [
    { to: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
    { to: '/boards', label: t('nav.boards'), icon: Palette },
    { to: '/templates', label: t('nav.templates'), icon: LayoutGrid },
    { to: '/goals', label: t('nav.goals'), icon: Target },
    { to: '/calendar', label: t('nav.calendar'), icon: Calendar },
    { to: '/reminders', label: t('nav.reminders'), icon: Bell, badge: unreadCount },
    { to: '/analytics', label: t('nav.analytics'), icon: BarChart3 },
    { to: '/motivation', label: t('nav.motivation'), icon: Flame },
    { to: '/settings', label: t('nav.settings'), icon: Settings },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#FAF9F6] dark:bg-[#171412] border-r border-stone-200/80 dark:border-stone-800/90 px-4 py-5">
      <div>
        <div className="flex items-center justify-between px-2 mb-7">
          <Link
            to="/dashboard"
            className="text-lg font-bold tracking-tight text-stone-900 dark:text-[#FAF9F6] font-[var(--font-display)] whitespace-nowrap"
          >
            DREAVIQUE
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              location.pathname === item.to ||
              (item.to === '/boards' && location.pathname.startsWith('/studio'));
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#F3EFFF] text-[#5B21B6] dark:bg-[#2B2242] dark:text-[#DDD6FE]'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800/70 dark:hover:text-stone-100'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="text-xs font-semibold tabular-nums text-[#6D28D9] dark:text-[#C4B5FD]">
                    {item.badge}
                  </span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 mt-4 border-t border-stone-200/80 dark:border-stone-800/90 space-y-3">
        <div className="flex items-center justify-between px-2 gap-2">
          <LanguageSelect compact />
          <ThemeToggle />
        </div>

        <div className="flex items-center gap-3 px-2 pt-1">
          <div className="w-8 h-8 rounded-full bg-[#EDE9FE] dark:bg-[#2B2242] text-[#6D28D9] dark:text-[#DDD6FE] flex items-center justify-center text-xs font-semibold shrink-0">
            {(profile?.fullName || user.displayName || 'D').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">
              {profile?.fullName || user.displayName || 'Dreamer'}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
              Local workspace
            </p>
          </div>
          <Link
            to="/"
            title={t('nav.backHome')}
            aria-label={t('nav.backHome')}
            className="p-1.5 rounded-md text-stone-500 hover:text-[#6D28D9] hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0"
          >
            <Home className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#FAF9F6] dark:bg-[#141210] text-[#292524] dark:text-[#F5F2ED]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-stone-200/80 dark:border-stone-800/90 bg-[#FAF9F6]/90 dark:bg-[#141210]/90 backdrop-blur-md no-print">
          <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 -ml-2 rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 shrink-0"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg font-semibold text-stone-900 dark:text-[#FAF9F6] truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="hidden sm:block text-xs text-stone-500 dark:text-stone-400 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {actions}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
