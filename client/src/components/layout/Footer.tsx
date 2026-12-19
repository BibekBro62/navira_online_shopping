import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { toast } from 'sonner';

import { Logo } from '@/components/layout/Logo';

import { BRAND_NAME, PRODUCT_CATEGORIES } from '@/utils/constants';

/** Brand icons were removed from lucide-react — small inline equivalents. */
function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M13.5 21v-7h2.4l.4-3h-2.8V9.1c0-.9.3-1.5 1.6-1.5H16V4.9c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4V11H7.5v3h2.3v7h3.7z" />
    </svg>
  );
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M4 3l7.1 9.5L4.4 21h2.5l5.2-6.7 4.3 6.7H20l-7.4-9.9L19.3 3h-2.5l-4.7 6.1L8.2 3H4z" />
    </svg>
  );
}

export function Footer() {
  const [email, setEmail] = useState('');

  const subscribe = (event: FormEvent) => {
    event.preventDefault();
    if (!email.trim()) return;
    toast.info('Newsletter launching soon — thank you for your interest.', {
      description: 'We will write to you at ' + email.trim(),
    });
    setEmail('');
  };

  return (
    <footer className="bg-gradient-to-b from-obsidian to-[#28331f] text-alabaster">
      {/* Newsletter band */}
      <div className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div>
            <h2 className="font-display text-3xl font-semibold">Join the inner circle</h2>
            <p className="mt-2 max-w-md text-sm text-alabaster/60">
              Early access to seasonal drops, private sales and styling notes from the studio.
            </p>
          </div>
          <form onSubmit={subscribe} className="flex w-full max-w-md items-center gap-2">
            <label htmlFor="footer-newsletter-email" className="sr-only">
              Email address
            </label>
            <input
              id="footer-newsletter-email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Your email address"
              className="h-12 w-full rounded-full border border-white/20 bg-white/5 px-5 text-sm text-alabaster outline-none placeholder:text-alabaster/40 focus:border-rust"
            />
            <button
              type="submit"
              className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-rust px-6 text-sm font-bold tracking-wide transition hover:bg-rust-deep"
            >
              Join <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </form>
        </div>
      </div>

      {/* Link columns */}
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <Logo variant="light" className="h-12 w-auto" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-alabaster/60">
            Modern editorial clothing crafted for everyday confidence — designed in small
            seasonal drops, delivered across Nepal.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="rounded-md bg-esewa px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-white">
              eSewa
            </span>
            <span className="rounded-md border border-white/25 bg-white/5 px-2.5 py-1 text-[11px] font-bold tracking-wide">
              Cash on Delivery
            </span>
          </div>
          <div className="mt-5 flex gap-3">
            {[
              { label: 'Instagram', href: 'https://www.instagram.com', Icon: InstagramIcon },
              { label: 'Facebook', href: 'https://www.facebook.com', Icon: FacebookIcon },
              { label: 'X (Twitter)', href: 'https://twitter.com', Icon: XIcon },
            ].map(({ label, href, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noreferrer"
                aria-label={label}
                className="rounded-full border border-white/20 p-2.5 transition hover:border-rust hover:bg-rust"
              >
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>

        <nav aria-label="Shop">
          <h3 className="text-xs font-bold tracking-[0.2em] text-alabaster/50 uppercase">Shop</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            {PRODUCT_CATEGORIES.slice(0, 6).map((category) => (
              <li key={category}>
                <Link
                  className="transition hover:text-brass"
                  to={`/shop?category=${encodeURIComponent(category)}`}
                >
                  {category}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Customer care">
          <h3 className="text-xs font-bold tracking-[0.2em] text-alabaster/50 uppercase">
            Customer Care
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link className="transition hover:text-brass" to="/orders">
                Track Your Order
              </Link>
            </li>
            <li>
              <Link className="transition hover:text-brass" to="/account">
                My Account & Addresses
              </Link>
            </li>
            <li>
              <Link className="transition hover:text-brass" to="/checkout">
                Checkout
              </Link>
            </li>
            <li>
              <Link className="transition hover:text-brass" to="/shop">
                Shop All
              </Link>
            </li>
          </ul>
          <p className="mt-6 text-sm leading-relaxed text-alabaster/60">
            Delivery: Kathmandu Valley Rs. 100 · Outside Rs. 200 · Free over Rs. 5,000.
          </p>
        </nav>

        <nav aria-label="Company">
          <h3 className="text-xs font-bold tracking-[0.2em] text-alabaster/50 uppercase">Company</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link className="transition hover:text-brass" to="/#story">
                Our Story
              </Link>
            </li>
            <li>
              <Link className="transition hover:text-brass" to="/#lookbook">
                Lookbook
              </Link>
            </li>
            <li>
              <Link className="transition hover:text-brass" to="/shop?sort=newest">
                New Arrivals
              </Link>
            </li>
            <li>
              <Link className="transition hover:text-brass" to="/shop?sort=best-selling">
                Best Sellers
              </Link>
            </li>
          </ul>
        </nav>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-alabaster/40 sm:flex-row sm:px-6 lg:px-8">
          <p>
            © {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.
          </p>
          <p>All prices in Rs. · Secure checkout with eSewa or Cash on Delivery</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
