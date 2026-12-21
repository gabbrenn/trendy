import {
  ArrowRight,
  BadgeCheck,
  Calendar,
  Compass,
  Gift,
  Heart,
  HelpCircle,
  Home,
  Mail,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Search,
  Settings,
  User,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { TrendyLogo } from '../../../components/common/TrendyLogo';
import {
  CONNECT_CATEGORIES,
  CONNECT_ONLINE_MEMBERS,
  CONNECT_POSTS,
  CONNECT_UPCOMING_EVENTS,
  type ConnectCategory,
} from '../data/mockConnect';

const SIDEBAR_ITEMS = [
  { id: 'home', label: 'Home', icon: Home, badge: null },
  { id: 'profile', label: 'My Profile', icon: User, badge: null },
  { id: 'messages', label: 'Messages', icon: Mail, badge: 3 },
  { id: 'friends', label: 'Friends', icon: Users, badge: null },
  { id: 'discover', label: 'Discover', icon: Compass, badge: null },
  { id: 'events', label: 'Events', icon: Calendar, badge: null },
  { id: 'settings', label: 'Settings', icon: Settings, badge: null },
  { id: 'support', label: 'Help & Support', icon: HelpCircle, badge: null },
] as const;

export function ConnectDashboardPage() {
  const [activeNav, setActiveNav] = useState<string>('home');
  const [activeCategory, setActiveCategory] = useState<ConnectCategory>('All Posts');
  const [searchQuery, setSearchQuery] = useState('');
  const [likedPostIds, setLikedPostIds] = useState<string[]>([]);
  const [followedAuthors, setFollowedAuthors] = useState<string[]>([]);
  const [joinedEventIds, setJoinedEventIds] = useState<string[]>([]);

  const toggleLike = (postId: string) => {
    setLikedPostIds((prev) =>
      prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId],
    );
  };

  const toggleFollow = (author: string) => {
    setFollowedAuthors((prev) =>
      prev.includes(author) ? prev.filter((name) => name !== author) : [...prev, author],
    );
  };

  const toggleJoinEvent = (eventId: string) => {
    setJoinedEventIds((prev) =>
      prev.includes(eventId) ? prev.filter((id) => id !== eventId) : [...prev, eventId],
    );
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredPosts = CONNECT_POSTS.filter((post) => {
    const matchesCategory = activeCategory === 'All Posts' || post.category === activeCategory;
    const matchesQuery =
      !normalizedQuery ||
      post.author.toLowerCase().includes(normalizedQuery) ||
      post.caption.toLowerCase().includes(normalizedQuery) ||
      post.location.toLowerCase().includes(normalizedQuery);
    return matchesCategory && matchesQuery;
  });

  return (
    <div className="w-full overflow-x-clip">
      <div className="flex w-full flex-col lg:flex-row">
        {/* Left Sidebar — flush with top navbar and left edge, no border radius */}
        <aside className="w-full shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:w-[230px] lg:border-r lg:border-b-0">
          <div className="flex flex-col gap-4 p-2.5 lg:sticky lg:top-[89px] lg:p-3">
            <nav
              aria-label="TRENDY Connect navigation"
              className="flex gap-1.5 overflow-x-auto pb-0.5 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0"
            >
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id);
                      if (item.id === 'events') setActiveCategory('Events');
                      if (item.id === 'friends') setActiveCategory('Friends');
                      if (item.id === 'home' || item.id === 'discover') {
                        setActiveCategory('All Posts');
                      }
                    }}
                    className={`flex shrink-0 items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors lg:w-full ${
                      isActive
                        ? 'bg-[var(--brand-magenta)] text-white'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== null && (
                      <span
                        className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold ${
                          isActive
                            ? 'bg-white text-[var(--brand-magenta)]'
                            : 'bg-[var(--brand-magenta)] text-white'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Join Promo Card (desktop only) */}
            <div className="hidden rounded-2xl border border-[var(--border-subtle)] bg-gradient-to-b from-[#3A1125] to-[#1A0811] p-4 text-center text-[#F3E9ED] lg:block">
              <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#B52E65]/25 text-[#E85C95]">
                <Gift className="h-5 w-5" />
              </div>
              <h2 className="mt-3 text-sm font-bold text-white">Join TRENDY Connect today!</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#D8BAC7]">
                Meet new people, make friends and share your moments.
              </p>
              <Link
                to="/register"
                className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--brand-magenta)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)]"
              >
                Get Started
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </aside>

        {/* Right Main Area — flush with top navbar and right edge */}
        <div className="min-w-0 flex-1">
          {/* Full-bleed Hero Banner — touches left sidebar, top nav, and right edge, no border radius */}
          <section className="relative w-full overflow-hidden border-b border-[var(--border-subtle)] bg-[#1B0912] text-white">
            <img
              src="/images/Burgundy%20Bedroom%20Elegance.png"
              alt="TRENDY Connect Community"
              className="absolute inset-0 h-full w-full object-cover object-right opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#100A0D]/95 via-[#2B0C1B]/78 to-transparent" />

            <div className="relative z-10 max-w-xl px-5 py-9 sm:px-8 sm:py-12 lg:px-10">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
                TRENDY <span className="text-[#E34E8B]">Connect</span>
              </h1>
              <p className="mt-2 text-sm font-semibold text-[#F3E9ED] sm:text-base lg:text-lg">
                Meet. Chat. Chill. Enjoy Together.
              </p>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-[#DFC8D2] sm:text-sm">
                Find your match, make new friends, and be part of our amazing community.
              </p>
              <button
                type="button"
                onClick={() => setActiveCategory('All Posts')}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--brand-magenta)] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)] sm:text-sm"
              >
                Explore People
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </section>

          {/* Feed + Right Rail Container */}
          <div className="grid grid-cols-1 gap-5 p-4 sm:p-5 lg:p-6 xl:grid-cols-[minmax(0,1fr)_260px]">
            {/* Main Feed Column */}
            <div className="min-w-0 space-y-5">
              {/* Category Filter Pills & Search */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  {CONNECT_CATEGORIES.map((category) => {
                    const isActive = activeCategory === category;
                    return (
                      <button
                        key={category}
                        type="button"
                        onClick={() => setActiveCategory(category)}
                        className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                          isActive
                            ? 'border-[var(--brand-magenta)] bg-[var(--brand-magenta)] text-white'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--brand-magenta)]/60 hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {category}
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full shrink-0 sm:w-52">
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search people, posts..."
                    aria-label="Search people or posts"
                    className="w-full rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] py-1.5 pr-9 pl-3.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
                  />
                  <Search className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                </div>
              </div>

              {/* Community Posts Grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredPosts.map((post) => {
                  const isLiked = likedPostIds.includes(post.id);
                  const isFollowing = followedAuthors.includes(post.author);
                  const likeCount = post.likes + (isLiked ? 1 : 0);

                  return (
                    <article
                      key={post.id}
                      className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                      style={{ boxShadow: 'var(--shadow-card)' }}
                    >
                      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--bg-surface-elevated)]">
                        <img
                          src={post.imageUrl}
                          alt={`${post.author} post`}
                          className="h-full w-full object-cover object-top"
                          loading="lazy"
                        />
                        <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              post.isOnline ? 'bg-emerald-400' : 'bg-white/50'
                            }`}
                          />
                          {post.statusLabel}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <img
                              src={post.avatarUrl}
                              alt={post.author}
                              className="h-8 w-8 shrink-0 rounded-full border border-[var(--border-strong)] object-cover"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1">
                                <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                                  {post.author}
                                </span>
                                {post.verified && (
                                  <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[var(--brand-magenta)]" />
                                )}
                              </div>
                              <p className="truncate text-[10px] text-[var(--text-muted)]">
                                {post.location} &bull; {post.ageGender}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-label={`More options for ${post.author}`}
                            className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </div>

                        <p className="mt-2.5 line-clamp-2 text-xs text-[var(--text-secondary)]">
                          {post.caption}
                        </p>

                        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                          <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
                            <button
                              type="button"
                              onClick={() => toggleLike(post.id)}
                              aria-label={isLiked ? 'Unlike post' : 'Like post'}
                              className="inline-flex items-center gap-1 transition-colors hover:text-[var(--brand-magenta)]"
                            >
                              <Heart
                                className="h-3.5 w-3.5"
                                fill={isLiked ? '#B52E65' : 'none'}
                                stroke={isLiked ? '#B52E65' : 'currentColor'}
                              />
                              <span>{likeCount}</span>
                            </button>
                            <span className="inline-flex items-center gap-1">
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>{post.comments}</span>
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleFollow(post.author)}
                            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[10px] font-semibold transition-colors ${
                              isFollowing
                                ? 'border-[var(--brand-magenta)] bg-[var(--brand-magenta)] text-white'
                                : 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)]'
                            }`}
                          >
                            {isFollowing ? 'Following' : 'Follow'}
                            {!isFollowing && <ArrowRight className="h-3 w-3" />}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}

                {/* Join the Community Promo Tile */}
                <div
                  className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-gradient-to-b from-[#2A0B1B] to-[#12060C] p-6 text-center text-[#F3E9ED]"
                  style={{ boxShadow: 'var(--shadow-card)' }}
                >
                  <TrendyLogo showWordmark={false} size="lg" />
                  <h3 className="mt-4 text-base font-bold text-white">
                    TRENDY <span className="text-[#E34E8B]">Connect</span>
                  </h3>
                  <p className="mt-1 text-xs text-[#DFC8D2]">Be part of something special.</p>
                  <Link
                    to="/register"
                    className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-magenta)] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)]"
                  >
                    Join the Community
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              {filteredPosts.length === 0 && (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-10 text-center text-xs text-[var(--text-muted)]">
                  No community posts match your filter. Try another category or search term.
                </div>
              )}

              {/* Bottom Community CTA Strip */}
              <section className="relative overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#200915] px-5 py-5 text-white sm:px-6">
                <img
                  src="/images/Burgundy%20Satin%20Lingerie%20Glamour.png"
                  alt="Grow Your Circle"
                  className="absolute inset-0 h-full w-full object-cover opacity-30"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#16060E]/95 via-[#3B1024]/85 to-[#B52E65]/30" />
                <div className="relative z-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-3.5">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-magenta)]/25 text-[#E85C95]">
                      <Users className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="text-sm font-bold sm:text-base">Grow Your Circle</h2>
                      <p className="text-xs text-[#DFC8D2]">
                        Follow people, chat, and discover new connections.
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/register"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--brand-magenta)] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)]"
                  >
                    Explore Community
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </section>
            </div>

            {/* Right Rail: Online Now & Upcoming Events */}
            <aside className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:flex xl:flex-col">
              <section
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                style={{ boxShadow: 'var(--shadow-card)' }}
              >
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                    Online Now
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveCategory('All Posts')}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--brand-magenta)] hover:underline"
                  >
                    See all <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

                <ul className="space-y-2.5">
                  {CONNECT_ONLINE_MEMBERS.map((member) => (
                    <li key={member.id} className="flex items-center gap-2.5">
                      <div className="relative shrink-0">
                        <img
                          src={member.avatarUrl}
                          alt={member.username}
                          className="h-8 w-8 rounded-full border border-[var(--border-strong)] object-cover"
                        />
                        <span className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-surface)] bg-emerald-400" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {member.username}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)]">{member.status}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                style={{ boxShadow: 'var(--shadow-card)' }}
              >
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-xs font-bold text-[var(--text-primary)]">Upcoming Events</h2>
                  <button
                    type="button"
                    onClick={() => setActiveCategory('Events')}
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[var(--brand-magenta)] hover:underline"
                  >
                    See all <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

                {CONNECT_UPCOMING_EVENTS.map((event) => {
                  const joined = joinedEventIds.includes(event.id);
                  return (
                    <div key={event.id} className="space-y-2.5">
                      <div className="aspect-[16/10] overflow-hidden rounded-xl bg-[var(--bg-surface-elevated)]">
                        <img
                          src={event.imageUrl}
                          alt={event.title}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-[var(--text-primary)]">
                          {event.title}
                        </h3>
                        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                          <Calendar className="h-3 w-3 text-[var(--brand-magenta)]" />
                          {event.dateTime}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                          <MapPin className="h-3 w-3 text-[var(--brand-magenta)]" />
                          {event.location}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleJoinEvent(event.id)}
                        className={`w-full rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                          joined
                            ? 'border border-[var(--brand-magenta)] bg-transparent text-[var(--brand-magenta)]'
                            : 'bg-[var(--brand-magenta)] text-white hover:bg-[var(--brand-magenta-hover)]'
                        }`}
                      >
                        {joined ? 'Joined' : 'Join Event'}
                      </button>
                    </div>
                  );
                })}
              </section>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
