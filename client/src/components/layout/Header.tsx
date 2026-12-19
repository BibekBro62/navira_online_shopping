import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
  ChevronDown,
  LogOut,
  Menu,
  Search,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { cn } from '@/lib/cn';
import { Logo } from '@/components/layout/Logo';
import { logout } from '@/services/auth.service';
import { useAuthStore } from '@/stores/auth.store';
import { selectCartCount, useCartStore } from '@/stores/cart.store';
import { useUiStore } from '@/stores/ui.store';
import { BRAND_NAME, PRODUCT_CATEGORIES } from '@/utils/constants';

const ANNOUNCEMENTS = [
  'Free delivery on orders over Rs. 5,000',
  'Cash on Delivery available nationwide',
  'Pay securely with eSewa',
  'New Season drop has arrived',
];

function AnnouncementBar() {
  const items = [...ANNOUNCEMENTS, ...ANNOUNCEMENTS];
  return (
    <div className="overflow-hidden bg-obsidian py-2 text-alabaster">
      <div className="flex w-max animate-marquee items-center gap-10 pr-10">
        {[...items, ...items].map((text, index) => (
          <span
            key={index}
            className="flex items-center gap-10 text-[11px] font-semibold tracking-[0.18em] whitespace-nowrap uppercase"
          >
            {text}
            <span className="text-brass" aria-hidden>
              ◆
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

const NAV_LINKS = [
  { label: 'New In', to: '/shop?sort=newest' },
  { label: 'Women', to: '/shop?gender=women' },
  { label: 'Men', to: '/shop?gender=men' },
  { label: 'Lookbook', to: '/#lookbook' },
];

export function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const onShopPage = location.pathname === '/shop';
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const clearUser = useAuthStore((state) => state.clearUser);
  const cartCount = useCartStore(selectCartCount);
  const openCart = useUiStore((state) => state.openCart);
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    const term = query.trim();
    navigate(term ? `/shop?search=${encodeURIComponent(term)}` : '/shop');
    setSearchOpen(false);
    setMobileOpen(false);
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Session may already be gone — clear local state regardless.
    }
    clearUser();
    queryClient.clear();
    toast.success('You have been logged out');
    navigate('/');
  };

  // Active state must consider search params, not just the pathname:
  // NavLink's isActive only compares the path, so /shop?gender=women would
  // light up New In, Women and Men simultaneously. Compare params instead.
  const navLinkClass = (active: boolean) =>
    cn(
      'relative text-[12px] font-semibold tracking-[0.16em] text-charcoal uppercase transition-colors after:absolute after:-bottom-1.5 after:left-0 after:h-[2px] after:w-0 after:bg-rust after:transition-all after:duration-300 hover:text-rust hover:after:w-full',
      active && 'text-rust after:w-full',
    );

  return (
    <header className="sticky top-0 z-40">
      <AnnouncementBar />
      <div
        className={cn(
          'border-b border-line bg-alabaster/95 backdrop-blur-md transition-shadow duration-300',
          scrolled && 'shadow-[0_8px_30px_rgba(15,15,17,0.06)]',
        )}
      >
        <div
          className={cn(
            'mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 transition-all duration-300 sm:px-6 lg:px-8',
            scrolled ? 'h-[60px]' : 'h-[72px]',
          )}
        >
          {/* Left nav (desktop) */}
          <nav className="hidden flex-1 items-center gap-7 lg:flex" aria-label="Primary">
            <Link
              to="/shop?sort=newest"
              className={navLinkClass(onShopPage && searchParams.get('sort') === 'newest')}
            >
              New In
            </Link>
            <Link
              to="/shop?gender=women"
              className={navLinkClass(onShopPage && searchParams.get('gender') === 'women')}
            >
              Women
            </Link>
            <Link
              to="/shop?gender=men"
              className={navLinkClass(onShopPage && searchParams.get('gender') === 'men')}
            >
              Men
            </Link>

            {/* Categories mega-dropdown */}
            <div className="group relative">
              <button
                type="button"
                className={cn(
                  'relative flex items-center gap-1 text-[12px] font-semibold tracking-[0.16em] uppercase transition-colors after:absolute after:-bottom-1.5 after:left-0 after:h-[2px] after:bg-rust after:transition-all after:duration-300 group-hover:text-rust',
                  onShopPage && searchParams.get('category')
                    ? 'text-rust after:w-full'
                    : 'text-charcoal after:w-0 group-hover:after:w-full',
                )}
              >
                Categories
                <ChevronDown className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-180" />
              </button>
              <div className="invisible absolute top-full left-1/2 z-50 w-64 -translate-x-1/2 translate-y-1 pt-4 opacity-0 transition-all duration-300 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-xl">
                  {PRODUCT_CATEGORIES.map((category) => (
                    <Link
                      key={category}
                      to={`/shop?category=${encodeURIComponent(category)}`}
                      className="block px-5 py-3 text-sm text-charcoal transition-colors hover:bg-cream hover:text-rust"
                    >
                      {category}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <Link to="/#lookbook" className={navLinkClass(false)}>
              Lookbook
            </Link>
          </nav>

          {/* Mobile menu button */}
          <button
            type="button"
            className="rounded-full p-2 transition hover:bg-charcoal/5 lg:hidden"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((value) => !value)}
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>

          {/* Logo */}
          <Link
            to="/"
            aria-label={`${BRAND_NAME} home`}
            className="shrink-0 transition-opacity hover:opacity-85"
          >
            <Logo variant="dark" className="h-10 w-auto sm:h-11" />
          </Link>

          {/* Right actions */}
          <div className="flex flex-1 items-center justify-end gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((value) => !value)}
              aria-label="Search products"
              aria-expanded={searchOpen}
              className="rounded-full p-2.5 transition hover:bg-charcoal/5 hover:text-rust"
            >
              <Search className="h-5 w-5" />
            </button>

            {user ? (
              <div className="group relative">
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-full p-2.5 transition hover:bg-charcoal/5"
                  aria-label="Account menu"
                >
                  <UserIcon className="h-5 w-5" />
                  <span className="hidden max-w-24 truncate text-sm font-semibold sm:block">
                    {user.name.split(' ')[0]}
                  </span>
                </button>
                <div className="invisible absolute top-full right-0 z-50 w-52 pt-3 opacity-0 transition-all duration-300 group-hover:visible group-hover:opacity-100">
                  <div className="overflow-hidden rounded-2xl border border-line bg-white py-2 shadow-xl">
                    <Link to="/account" className="block px-5 py-2.5 text-sm hover:bg-cream">
                      My Account
                    </Link>
                    <Link to="/orders" className="block px-5 py-2.5 text-sm hover:bg-cream">
                      Track Orders
                    </Link>
                    {user.role !== 'customer' && (
                      <Link to="/admin" className="block px-5 py-2.5 text-sm font-bold text-admin-indigo hover:bg-cream">
                        Admin Dashboard
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-2 px-5 py-2.5 text-left text-sm text-sale hover:bg-cream"
                    >
                      <LogOut className="h-4 w-4" /> Log Out
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-2 rounded-full p-2.5 transition hover:bg-charcoal/5 hover:text-rust"
                aria-label="Sign in"
              >
                <UserIcon className="h-5 w-5" />
                <span className="hidden text-sm font-semibold sm:block">Sign In</span>
              </Link>
            )}

            <button
              type="button"
              onClick={openCart}
              aria-label={`Open bag, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
              className="relative rounded-full p-2.5 transition hover:bg-charcoal/5 hover:text-rust"
            >
              <ShoppingBag className="h-5 w-5" />
              {cartCount > 0 && (
                <span className="absolute top-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-rust text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Expanding search row */}
        {searchOpen && (
          <div className="border-t border-line bg-alabaster">
            <form
              onSubmit={submitSearch}
              className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4 sm:px-6"
            >
              <Search className="h-5 w-5 shrink-0 text-fog" aria-hidden />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search shirts, coats, dresses…"
                className="w-full bg-transparent text-base outline-none placeholder:text-fog/60"
                aria-label="Search products"
              />
              <button
                type="submit"
                className="shrink-0 rounded-full bg-obsidian px-5 py-2 text-xs font-bold tracking-widest text-alabaster uppercase transition hover:bg-rust"
              >
                Search
              </button>
            </form>
          </div>
        )}

        {/* Mobile nav panel */}
        {mobileOpen && (
          <nav className="border-t border-line bg-alabaster px-4 py-4 lg:hidden" aria-label="Mobile">
            <div className="grid gap-1">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.label}
                  to={link.to}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-3 font-display text-lg hover:bg-cream"
                >
                  {link.label}
                </Link>
              ))}
              <p className="px-3 pt-3 pb-1 text-[11px] font-bold tracking-[0.18em] text-fog uppercase">
                Categories
              </p>
              <div className="flex flex-wrap gap-2 px-3 pb-2">
                {PRODUCT_CATEGORIES.map((category) => (
                  <Link
                    key={category}
                    to={`/shop?category=${encodeURIComponent(category)}`}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-full border border-line bg-white px-3.5 py-1.5 text-sm transition hover:border-rust hover:text-rust"
                  >
                    {category}
                  </Link>
                ))}
              </div>
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}

export default Header;
