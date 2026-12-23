import {
  Bell,
  ChevronDown,
  ClipboardCheck,
  CreditCard,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { TrendyLogo } from '../../../components/common/TrendyLogo';
import { useAuth } from '../../../hooks/useAuth';
import { sellerApi } from '../../../services/sellerApi';

export function AdminLayout() {
  const { user, accessToken, logout } = useAuth();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingCount, setPendingCount] = useState<number>(0);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    sellerApi
      .listApplicationsForAdmin(accessToken, { status: 'PENDING', page: 1, limit: 1 })
      .then((res) => {
        if (active) setPendingCount(res.pagination.total);
      })
      .catch(() => {
        // Keep badge at 0 if silent fetch fails
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  if (!user) {
    return null;
  }

  const adminName =
    user.firstName || user.lastName
      ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim()
      : 'Platform Admin';

  const initials = (
    (user.firstName?.[0] ?? '') + (user.lastName?.[0] ?? '') ||
    user.email?.[0] ||
    'PA'
  ).toUpperCase();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(
      trimmed
        ? `/admin/customers?search=${encodeURIComponent(trimmed)}`
        : '/admin/customers',
    );
  };

  const primaryNav = [
    { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true },
    { label: 'Products', to: '/admin/products', icon: ShoppingBag, end: false },
    { label: 'Categories', to: '/admin/categories', icon: FolderTree, end: false },
    { label: 'Customers', to: '/admin/customers', icon: Users, end: false },
    { label: 'Messages', to: '/admin/messages', icon: MessageSquare, end: false },
    {
      label: 'Seller Applications',
      to: '/admin/seller-applications',
      icon: ClipboardCheck,
      end: false,
      badgeCount: pendingCount > 0 ? pendingCount : undefined,
    },
    { label: 'Independent Sellers', to: '/admin/sellers', icon: Store, end: false },
  ];

  const upcomingNav = [
    { label: 'Orders', icon: Package },
    { label: 'Payments & Finance', icon: CreditCard },
  ];

  const renderSidebarBody = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col bg-[#49152d] text-white select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <Link to="/admin" onClick={onNavigate} className="flex flex-col">
          <TrendyLogo size="sm" inverted />
          <span className="mt-1 pl-9 text-[9px] font-medium tracking-[0.22em] text-white/60 uppercase">
            Shop Smarter
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close admin menu"
          className="rounded p-1 text-white/70 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Platform Admin navigation" className="flex-1 overflow-y-auto px-3 py-4">
        <div className="space-y-1">
          {primaryNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-md px-3 py-2.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[#b52e65] text-white'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.badgeCount !== undefined && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#b52e65] px-1.5 text-[10px] font-semibold text-white ring-1 ring-white/25">
                    {item.badgeCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </div>

        <div className="my-4 border-t border-white/10" />

        <div className="space-y-1">
          {upcomingNav.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                aria-disabled="true"
                className="flex items-center justify-between rounded-md px-3 py-2 text-xs font-medium text-white/40"
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-white/55">
                  Soon
                </span>
              </div>
            );
          })}
        </div>

        <div className="my-4 border-t border-white/10" />

        <div
          aria-disabled="true"
          className="flex items-center justify-between rounded-md px-3 py-2 text-xs font-medium text-white/40"
        >
          <span className="flex items-center gap-3">
            <Settings className="h-4 w-4 shrink-0" />
            Platform Settings
          </span>
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-white/55">
            Soon
          </span>
        </div>
      </nav>

      {/* Admin User & Logout Footer */}
      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#b52e65] text-xs font-semibold text-white">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">{adminName}</p>
            <p className="truncate text-[11px] text-white/60">{user.email ?? 'admin@trendy.rw'}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8f6f7] text-[#2a0c1a]">
      {/* Desktop Fixed Burgundy Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block">
        {renderSidebarBody()}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 shadow-xl">
            {renderSidebarBody(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-col lg:pl-60">
        {/* Compact Topbar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[#e8dde2] bg-white px-4 sm:px-6">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open admin navigation"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#e2d4db] text-[#49152d] hover:bg-[#f8f6f7] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <form onSubmit={handleSearch} className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8c6275]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users, sellers or applications..."
                className="w-full rounded border border-[#e5dce0] bg-[#f8f6f7] py-1.5 pr-3 pl-9 text-xs text-[#2a0c1a] placeholder:text-[#8c6275] focus:border-[#b52e65] focus:bg-white focus:outline-none"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/admin/seller-applications"
              aria-label={`Pending seller applications: ${pendingCount}`}
              title="Pending seller applications"
              className="relative inline-flex h-8 w-8 items-center justify-center rounded border border-transparent text-[#49152d] hover:border-[#e5dce0] hover:bg-[#f8f6f7]"
            >
              <Bell className="h-4 w-4" />
              {pendingCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#b52e65] px-1 text-[10px] font-semibold text-white">
                  {pendingCount}
                </span>
              )}
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded border border-transparent px-2.5 py-1.5 text-xs font-medium text-[#2a0c1a] hover:border-[#e5dce0] hover:bg-[#f8f6f7]"
              >
                <span className="hidden sm:inline">{adminName}</span>
                <span className="sm:hidden">{initials}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#8c6275]" />
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-48 rounded-md border border-[#e5dce0] bg-white py-1 shadow-md">
                  <div className="border-b border-[#f0e6ea] px-3 py-2">
                    <p className="truncate text-xs font-semibold text-[#2a0c1a]">{adminName}</p>
                    <p className="truncate text-[11px] text-[#8c6275]">
                      {user.email ?? 'PLATFORM_ADMIN'}
                    </p>
                  </div>
                  <Link
                    to="/"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs text-[#49152d] hover:bg-[#f8f6f7]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    View Storefront
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#b52e65] hover:bg-[#f8f6f7]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Workspace Outlet */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
