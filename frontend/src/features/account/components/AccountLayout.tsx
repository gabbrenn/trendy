import {
  Bell,
  ChevronDown,
  ExternalLink,
  Heart,
  Home,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { TrendyLogo } from '../../../components/common/TrendyLogo';
import { useAuth } from '../../../hooks/useAuth';
import { useMessagingSocket } from '../../../hooks/useMessagingSocket';
import { resolveApiAssetUrl } from '../../../services/api';
import { messagingApi } from '../../../services/messagingApi';

export function AccountLayout() {
  const { user, accessToken, logout } = useAuth();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [unreadMessages, setUnreadMessages] = useState(0);

  const refreshUnread = useCallback(() => {
    if (!accessToken) return;
    messagingApi
      .getCustomerUnreadCount(accessToken)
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

  if (!user) {
    return null;
  }

  const displayName =
    user.firstName || user.lastName
      ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim()
      : 'TRENDY Member';

  const initials = (
    (user.firstName?.[0] ?? '') + (user.lastName?.[0] ?? '') ||
    user.email?.[0] ||
    'T'
  ).toUpperCase();

  const avatarSrc = resolveApiAssetUrl(user.avatarUrl);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleProductSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
  };

  const navItems = [
    { label: 'My Account', to: '/account', icon: Home, end: true },
    { label: 'Profile', to: '/account/profile', icon: UserIcon, end: false },
    { label: 'Delivery Addresses', to: '/account/addresses', icon: MapPin, end: false },
    { label: 'Wishlist', to: '/account/wishlist', icon: Heart, end: false },
    {
      label: 'Messages',
      to: '/account/messages',
      icon: MessageSquare,
      end: false,
      badge: unreadMessages > 0 ? String(unreadMessages) : undefined,
    },
    { label: 'My Orders', icon: ShoppingBag, disabled: true, badge: 'Soon' },
    { label: 'Security & Settings', to: '/account/security', icon: ShieldCheck, end: false },
  ];

  const renderSidebarBody = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col bg-[#49152d] text-white select-none">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <Link to="/" onClick={onNavigate} className="flex flex-col">
          <TrendyLogo size="sm" inverted />
          <span className="mt-1 pl-9 text-[9px] font-medium tracking-[0.22em] text-white/60 uppercase">
            Shop Smarter
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close account menu"
          className="rounded p-1 text-white/70 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Customer Identity */}
      <div className="border-b border-white/10 px-5 py-5 text-center">
        {avatarSrc ? (
          <img
            src={avatarSrc}
            alt={displayName}
            className="mx-auto h-14 w-14 rounded-full border-2 border-white/25 object-cover"
          />
        ) : (
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/25 bg-white/10 text-base font-semibold text-white">
            {initials}
          </div>
        )}
        <p className="mt-2.5 truncate text-sm font-semibold text-white">{displayName}</p>
        <p className="mt-0.5 truncate text-[11px] text-white/65">
          {user.email ?? user.phone ?? ''}
        </p>
      </div>

      {/* Lightweight Customer Navigation */}
      <nav aria-label="Customer account navigation" className="flex-1 overflow-y-auto px-3 py-4">
        <div className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            if (item.disabled || !item.to) {
              return (
                <div
                  key={item.label}
                  aria-disabled="true"
                  className="flex items-center justify-between rounded-md px-3 py-2.5 text-xs font-medium text-white/45"
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </span>
                  {item.badge && (
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-white/60">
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
                  `flex items-center gap-3 rounded-md px-3 py-2.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[#b52e65] text-white'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </div>

        {(user.role === 'CUSTOMER' || user.role === 'INDEPENDENT_SELLER') && (
          <div className="mt-4 border-t border-white/10 pt-3">
            <Link
              to={user.role === 'INDEPENDENT_SELLER' ? '/seller' : '/sell'}
              onClick={onNavigate}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-xs font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Store className="h-4 w-4 shrink-0" />
              {user.role === 'INDEPENDENT_SELLER' ? 'Seller Dashboard' : 'Sell on TRENDY'}
            </Link>
          </div>
        )}
      </nav>

      {/* Logout */}
      <div className="border-t border-white/10 p-4">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          Log out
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
        {/* Compact Shopping Topbar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[#e8dde2] bg-white px-4 sm:px-6">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open account navigation"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#e2d4db] text-[#49152d] hover:bg-[#f8f6f7] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <form onSubmit={handleProductSearch} className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8c6275]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search for products..."
                className="w-full rounded border border-[#e5dce0] bg-[#f8f6f7] py-1.5 pr-3 pl-9 text-xs text-[#2a0c1a] placeholder:text-[#8c6275] focus:border-[#b52e65] focus:bg-white focus:outline-none"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/account/wishlist"
              aria-label="Saved wishlist"
              title="My Wishlist"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-transparent text-[#49152d] hover:border-[#e5dce0] hover:bg-[#f8f6f7]"
            >
              <Bell className="h-4 w-4" />
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded border border-transparent px-2.5 py-1.5 text-xs font-medium text-[#2a0c1a] hover:border-[#e5dce0] hover:bg-[#f8f6f7]"
              >
                <span className="hidden sm:inline">{displayName}</span>
                <span className="sm:hidden">{initials}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#8c6275]" />
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-48 rounded-md border border-[#e5dce0] bg-white py-1 shadow-md">
                  <Link
                    to="/"
                    onClick={() => setAccountMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-xs text-[#49152d] hover:bg-[#f8f6f7]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Continue Shopping
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#b52e65] hover:bg-[#f8f6f7]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Account Workspace */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
