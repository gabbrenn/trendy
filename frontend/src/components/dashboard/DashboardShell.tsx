import { Menu, X, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';

export interface DashboardNavItem {
  label: string;
  to?: string;
  icon: LucideIcon;
  end?: boolean;
  disabled?: boolean;
  badge?: string;
}

export interface DashboardFooterAction {
  label: string;
  to?: string;
  onClick?: () => void;
  icon: LucideIcon;
  accent?: boolean;
}

interface DashboardShellProps {
  workspaceLabel: string;
  identityTitle: string;
  identitySubtitle?: string;
  identityAvatar?: ReactNode;
  navItems: DashboardNavItem[];
  footerActions?: DashboardFooterAction[];
  children: ReactNode;
}

export function DashboardShell({
  workspaceLabel,
  identityTitle,
  identitySubtitle,
  identityAvatar,
  navItems,
  footerActions = [],
  children,
}: DashboardShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const renderNavContent = (onNavigate?: () => void) => (
    <>
      <nav aria-label={`${workspaceLabel} navigation`} className="space-y-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          if (item.disabled || !item.to) {
            return (
              <div
                key={item.label}
                aria-disabled="true"
                className="flex items-center justify-between rounded px-3 py-2 text-xs font-medium text-[var(--text-muted)] opacity-65"
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge && (
                  <span className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                    {item.badge}
                  </span>
                )}
              </div>
            );
          }

          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center justify-between rounded px-3 py-2 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--brand-magenta)] text-white'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </span>
              {item.badge && (
                <span className="rounded bg-black/10 px-1.5 py-0.5 text-[10px] font-semibold">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {footerActions.length > 0 && (
        <div className="mt-5 space-y-0.5 border-t border-[var(--border-subtle)] pt-4">
          {footerActions.map((action) => {
            const Icon = action.icon;
            const cls = `flex w-full items-center gap-2.5 rounded px-3 py-2 text-left text-xs font-medium transition-colors hover:bg-[var(--bg-surface-elevated)] ${
              action.accent
                ? 'text-[var(--brand-magenta)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`;

            if (action.to) {
              return (
                <Link key={action.label} to={action.to} onClick={onNavigate} className={cls}>
                  <Icon className="h-4 w-4 shrink-0" />
                  {action.label}
                </Link>
              );
            }

            return (
              <button
                key={action.label}
                type="button"
                onClick={() => {
                  onNavigate?.();
                  action.onClick?.();
                }}
                className={cls}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {action.label}
              </button>
            );
          })}
        </div>
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      {/* Mobile Collapsible Workspace Bar */}
      <div className="mb-5 lg:hidden">
        <div className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            {identityAvatar}
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-wider text-[var(--brand-magenta)] uppercase">
                {workspaceLabel}
              </p>
              <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                {identityTitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-expanded={mobileNavOpen}
            aria-label="Toggle workspace menu"
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--brand-magenta)]"
          >
            {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            Menu
          </button>
        </div>

        {mobileNavOpen && (
          <div className="mt-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
            {renderNavContent(() => setMobileNavOpen(false))}
          </div>
        )}
      </div>

      {/* Desktop Integrated Sidebar + Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr] lg:items-start">
        <aside className="hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:sticky lg:top-24 lg:block">
          <div className="mb-4 flex items-center gap-3 border-b border-[var(--border-subtle)] pb-4">
            {identityAvatar}
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-wider text-[var(--brand-magenta)] uppercase">
                {workspaceLabel}
              </p>
              <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                {identityTitle}
              </p>
              {identitySubtitle && (
                <p className="truncate text-[11px] text-[var(--text-muted)]">{identitySubtitle}</p>
              )}
            </div>
          </div>

          {renderNavContent()}
        </aside>

        <section className="min-w-0">{children}</section>
      </div>
    </div>
  );
}
