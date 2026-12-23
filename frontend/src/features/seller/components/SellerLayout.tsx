import {
  Bell,
  ChevronDown,
  ExternalLink,
  Headphones,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Truck,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { TrendyLogo } from '../../../components/common/TrendyLogo';
import { useAuth } from '../../../hooks/useAuth';
import { useMessagingSocket } from '../../../hooks/useMessagingSocket';
import { messagingApi } from '../../../services/messagingApi';
import { sellerApi } from '../../../services/sellerApi';

export function SellerLayout() {
  const { user, accessToken, logout } = useAuth();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [storeName, setStoreName] = useState<string | null>(null);
  const [unreadMessages, setUnreadMessages] = useState(0);

  const refreshUnread = useCallback(() => {
    if (!accessToken) return;
    messagingApi
      .getSellerUnreadCount(accessToken)
      .then((res) => setUnreadMessages(res.unreadCount))
      .catch(() => undefined);
  }, [accessToken]);

  useEffect(() => {
    refreshUnread();
  }, [refreshUnread]);

  useMessagingSocket({
    accessToken,
    onInboxUpdate: () => refreshUnread(),
    onConversationRead: () => refreshUnread(),
  });

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    sellerApi
      .getSellerDashboard(accessToken)
      .then((res) => {
        if (active) setStoreName(res.seller.storeName);
      })
      .catch(() => {
        // Fallback to user name if dashboard summary fails
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  if (!user) return null;

  const displayLabel =
    storeName ||
    (user.firstName || user.lastName
      ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim()
      : 'Seller Store');

  const initials = displayLabel
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || 'TS';

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const primaryNav = [
    { label: 'Seller Dashboard', to: '/seller', icon: LayoutDashboard, end: true },
    { label: 'Products', to: '/seller/products', icon: ShoppingBag, end: false },
    {
      label: 'Messages',
      to: '/seller/messages',
      icon: MessageSquare,
      end: false,
      badgeCount: unreadMessages > 0 ? unreadMessages : undefined,
    },
    { label: 'Store Profile', to: '/seller/profile', icon: Store, end: false },
  ];

  const upcomingNav = [
    { label: 'Inventory', icon: Package },
    { label: 'Orders', icon: Truck },
    { label: 'Settlements', icon: Wallet },
    { label: 'Settings', icon: Settings },
  ];

  const renderSidebarBody = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col bg-[#49152d] text-white select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <Link to="/seller" onClick={onNavigate} className="flex flex-col">
          <TrendyLogo size="sm" inverted />
          <span className="mt-1 pl-9 text-[9px] font-medium tracking-[0.22em] text-white/60 uppercase">
            Shop Smarter
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close seller menu"
          className="rounded p-1 text-white/70 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Independent Seller navigation" className="flex-1 overflow-y-auto px-3 py-4">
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
                  `flex items-center justify-between gap-3 rounded-md px-3 py-2.5 text-xs font-medium transition-colors ${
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
                  <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#b52e65] px-1.5 py-0.5 text-[10px] font-bold text-white">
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
      </nav>

      {/* Support & Logout Footer */}
      <div className="border-t border-white/10 p-4">
        <Link
          to="/contact"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-md px-3 py-2 text-xs text-white/80 transition-colors hover:bg-white/10 hover:text-white"
        >
          <Headphones className="h-4 w-4 shrink-0 text-white/70" />
          <div>
            <p className="font-semibold text-white">Need Help?</p>
            <p className="text-[11px] text-white/60">Contact Support</p>
          </div>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-2 flex w-full items-center gap-2.5 rounded-md border-t border-white/10 px-3 pt-3 pb-1 text-xs font-medium text-white/80 transition-colors hover:text-white"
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
              aria-label="Open seller navigation"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#e2d4db] text-[#49152d] hover:bg-[#f8f6f7] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8c6275]" />
              <input
                type="search"
                disabled
                placeholder="Search products, orders... (Upcoming)"
                aria-label="Search products and orders (upcoming)"
                className="w-full cursor-not-allowed rounded border border-[#e5dce0] bg-[#f8f6f7] py-1.5 pr-3 pl-9 text-xs text-[#8c6275] placeholder:text-[#8c6275]/80"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/seller/profile"
              aria-label="Store notifications and profile"
              title="Store Profile"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-transparent text-[#49152d] hover:border-[#e5dce0] hover:bg-[#f8f6f7]"
            >
              <Bell className="h-4 w-4" />
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded border border-transparent px-2 py-1 text-xs font-medium text-[#2a0c1a] hover:border-[#e5dce0] hover:bg-[#f8f6f7]"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#49152d] text-[10px] font-semibold text-white">
                  {initials}
                </span>
                <span className="hidden sm:inline">{displayLabel}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#8c6275]" />
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-52 rounded-md border border-[#e5dce0] bg-white py-1 shadow-md">
                  <div className="border-b border-[#f0e6ea] px-3 py-2">
                    <p className="truncate text-xs font-semibold text-[#2a0c1a]">{displayLabel}</p>
                    <p className="truncate text-[11px] text-[#8c6275]">
                      {user.email ?? user.phone ?? 'Independent Seller'}
                    </p>
                  </div>
                  <Link
                    to="/account"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs text-[#49152d] hover:bg-[#f8f6f7]"
                  >
                    <UserIcon className="h-3.5 w-3.5" />
                    My Shopping Account
                  </Link>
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
