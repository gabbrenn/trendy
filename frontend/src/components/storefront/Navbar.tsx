import { ChevronDown, LogOut, Menu, Moon, Search, ShieldCheck, ShoppingCart, Sun, Truck, User, X, Lock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useTheme } from '../../app/providers/ThemeProvider';
import { useAuth } from '../../hooks/useAuth';
import { TrendyLogo } from '../common/TrendyLogo';

interface NavbarProps {
  cartCount: number;
}

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Shop All', to: '/shop', hasChevron: true },
  { label: 'Intimate Wellness', to: '/shop?category=intimate-wellness', hasChevron: true },
  { label: 'Lingerie', to: '/shop?category=lingerie', hasChevron: true },
  { label: 'Personal Care', to: '/shop?category=personal-care', hasChevron: true },
  { label: 'Collections', to: '/shop?collection=featured', hasChevron: true },
];

export function Navbar({ cartCount }: NavbarProps) {
  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setSearchOpen(false);
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-page)]/95 backdrop-blur-md">
      {/* Top Announcement Bar */}
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-announcement)] px-4 py-1.5 text-[11px] text-[var(--text-secondary)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--brand-magenta)]" />
              Discreet Delivery
            </span>
            <span className="hidden text-[var(--border-strong)] sm:inline">|</span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-[var(--brand-magenta)]" />
              Secure Shopping
            </span>
            <span className="hidden text-[var(--border-strong)] md:inline">|</span>
            <span className="hidden items-center gap-1.5 md:inline-flex">
              <Truck className="h-3.5 w-3.5 text-[var(--brand-magenta)]" />
              Fast Delivery Across Rwanda
            </span>
          </div>
          <div className="font-medium text-[var(--text-primary)]">
            <span className="text-[var(--brand-magenta)]">18+</span> Adults Only
          </div>
        </div>
      </div>

      {/* Main Navigation */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to="/" aria-label="TRENDY Home" className="shrink-0">
          <TrendyLogo size="md" />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive && item.to === '/'
                    ? 'bg-[var(--brand-magenta)] text-white'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              {item.label}
              {item.hasChevron && <ChevronDown className="h-3.5 w-3.5 opacity-70" />}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="Toggle product search"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-[var(--text-primary)] transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-[var(--text-primary)] transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface-elevated)]"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {isAuthenticated && user?.role === 'PLATFORM_ADMIN' && (
            <Link
              to="/admin"
              className="hidden items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-magenta)] transition-colors hover:border-[var(--brand-magenta)] sm:inline-flex"
            >
              Admin
            </Link>
          )}

          {isAuthenticated && user?.role === 'INDEPENDENT_SELLER' && (
            <Link
              to="/seller"
              className="hidden items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-magenta)] transition-colors hover:border-[var(--brand-magenta)] sm:inline-flex"
            >
              Seller Portal
            </Link>
          )}

          <Link
            to={isAuthenticated ? '/account' : '/login'}
            aria-label={isAuthenticated ? 'Account overview' : 'Sign in'}
            title={isAuthenticated ? (user?.firstName || user?.email || 'Account') : 'Sign in'}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-transparent px-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <User className="h-4 w-4" />
            <span className="hidden sm:inline">
              {isAuthenticated ? (user?.firstName || 'Account') : 'Sign In'}
            </span>
          </Link>

          {isAuthenticated && (
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/', { replace: true });
              }}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-[var(--text-primary)] transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--brand-magenta)]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}

          <Link
            to="/cart"
            aria-label={`Shopping cart with ${cartCount} items`}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-transparent text-[var(--text-primary)] transition-colors hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <ShoppingCart className="h-4 w-4" />
            <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--brand-magenta)] px-1 text-[10px] font-bold text-white">
              {cartCount}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-primary)] lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
          <form onSubmit={handleSearchSubmit} className="mx-auto flex max-w-2xl items-center gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search intimate wellness, lingerie, personal care..."
              className="w-full rounded-full border border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
              autoFocus
            />
            <button
              type="submit"
              className="rounded-full bg-[var(--brand-magenta)] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)]"
            >
              Search
            </button>
          </form>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
