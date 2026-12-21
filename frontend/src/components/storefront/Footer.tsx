import { Mail, MapPin, Phone } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { TrendyLogo } from '../common/TrendyLogo';

export function Footer() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      return;
    }
    setSubscribed(true);
    setEmail('');
  };

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-footer)]">
      {/* Newsletter & Social Strip */}
      <div className="border-b border-[var(--border-subtle)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--brand-magenta)]">
              <Mail className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Subscribe to our Newsletter
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Get exclusive offers and discreet product updates.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubscribe} className="flex w-full max-w-md flex-col gap-2 sm:flex-row">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (subscribed) setSubscribed(false);
              }}
              placeholder="Enter your email address"
              aria-label="Email address for newsletter"
              className="flex-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--brand-magenta)] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full bg-[var(--brand-magenta)] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-magenta-hover)]"
            >
              {subscribed ? 'Subscribed' : 'Subscribe'}
            </button>
          </form>

          <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
            <span className="font-medium">Follow Us</span>
            <div className="flex items-center gap-2 text-[var(--text-primary)]">
              {['FB', 'X', 'IG', 'YT', 'TT'].map((network) => (
                <a
                  key={network}
                  href={`#${network.toLowerCase()}`}
                  onClick={(e) => e.preventDefault()}
                  aria-label={`TRENDY on ${network}`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[10px] font-bold transition-colors hover:border-[var(--brand-magenta)] hover:text-[var(--brand-magenta)]"
                >
                  {network}
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Columns */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-5">
        <div className="lg:col-span-1">
          <TrendyLogo size="md" showTagline />
        </div>

        <div>
          <h3 className="text-xs font-semibold tracking-wider text-[var(--text-primary)] uppercase">
            Quick Links
          </h3>
          <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
            <li><Link to="/" className="hover:text-[var(--brand-magenta)]">Home</Link></li>
            <li><Link to="/shop" className="hover:text-[var(--brand-magenta)]">Shop All</Link></li>
            <li><Link to="/connect" className="hover:text-[var(--brand-magenta)]">TRENDY Connect</Link></li>
            <li><Link to="/about" className="hover:text-[var(--brand-magenta)]">About Us</Link></li>
            <li><Link to="/contact" className="hover:text-[var(--brand-magenta)]">Contact Us</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold tracking-wider text-[var(--text-primary)] uppercase">
            Customer Care
          </h3>
          <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">
            <li><Link to="/faq" className="hover:text-[var(--brand-magenta)]">FAQs</Link></li>
            <li><Link to="/shipping" className="hover:text-[var(--brand-magenta)]">Shipping Policy</Link></li>
            <li><Link to="/returns" className="hover:text-[var(--brand-magenta)]">Returns &amp; Refunds</Link></li>
            <li><Link to="/privacy" className="hover:text-[var(--brand-magenta)]">Privacy Policy</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold tracking-wider text-[var(--text-primary)] uppercase">
            Get in Touch
          </h3>
          <ul className="mt-3 space-y-2.5 text-xs text-[var(--text-secondary)]">
            <li className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-[var(--brand-magenta)]" />
              <span>support@trendy.rw</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-[var(--brand-magenta)]" />
              <span>+250 788 123 456</span>
            </li>
            <li className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-[var(--brand-magenta)]" />
              <span>Kigali, Rwanda</span>
            </li>
          </ul>
        </div>

        <div>
          <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 items-center justify-center rounded-full border border-[var(--brand-magenta)] px-2 text-[11px] font-bold text-[var(--brand-magenta)]">
                18+
              </span>
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Adults Only
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
              By accessing this site, you confirm that you are 18 years or older.
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Legal Bar */}
      <div className="border-t border-[var(--border-subtle)] px-4 py-4 text-[11px] text-[var(--text-muted)] sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 sm:flex-row">
          <p>&copy; 2026 TRENDY. All rights reserved.</p>
          <div className="flex items-center gap-3">
            <Link to="/terms" className="hover:text-[var(--text-primary)]">Terms &amp; Conditions</Link>
            <span>|</span>
            <Link to="/privacy" className="hover:text-[var(--text-primary)]">Privacy Policy</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
