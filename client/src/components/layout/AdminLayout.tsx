import { Suspense, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import {
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  Star,
  Store,
  TicketPercent,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { cn } from '@/lib/cn';
import { logout } from '@/services/auth.service';
import { useAuthStore } from '@/stores/auth.store';
import { Logo } from '@/components/layout/Logo';
import { BRAND_NAME } from '@/utils/constants';

const NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', Icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: 'Products', Icon: Package, end: false },
  { to: '/admin/orders', label: 'Orders & Delivery', Icon: ShoppingBag, end: false },
  { to: '/admin/customers', label: 'Customers', Icon: Users, end: false },
  { to: '/admin/coupons', label: 'Coupons', Icon: TicketPercent, end: false },
  { to: '/admin/reviews', label: 'Reviews', Icon: Star, end: false },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const clearUser = useAuthStore((state) => state.clearUser);

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // Session may already be gone — clear local state regardless.
    }
    clearUser();
    toast.success('Logged out');
    navigate('/');
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5">
        <Link to="/admin" onClick={onNavigate} className="flex flex-col items-start gap-1.5">
          <Logo variant="dark" className="h-9 w-auto" />
          <span className="text-[10px] font-bold tracking-[0.22em] text-admin-indigo uppercase">
            Admin Portal
          </span>
        </Link>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Admin">
        {NAV_ITEMS.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors',
                isActive
                  ? 'bg-admin-indigo text-white shadow-md shadow-indigo-600/25'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-charcoal',
              )
            }
          >
            <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-100 p-4">
        <Link
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-charcoal"
        >
          <Store className="h-[18px] w-[18px]" aria-hidden /> View Storefront
        </Link>
        {user && (
          <div className="mt-3 flex items-center gap-3 rounded-xl bg-admin-canvas px-3 py-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-admin-indigo font-display text-sm font-bold text-white" aria-hidden>
              {user.name.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-charcoal">{user.name}</span>
              <span className="block truncate text-xs text-fog capitalize">{user.role}</span>
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Log out"
              className="rounded-full p-2 text-slate-500 transition hover:bg-white hover:text-sale"
            >
              <LogOut className="h-4 w-4" aria-hidden />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const user = useAuthStore((state) => state.user);
  const location = useLocation();
  const currentNav = [...NAV_ITEMS]
    .sort((a, b) => b.to.length - a.to.length)
    .find((item) =>
      item.end ? location.pathname === '/admin' : location.pathname.startsWith(item.to),
    );

  return (
    <div className="min-h-screen bg-admin-canvas">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-slate-200 bg-white lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile topbar */}
      <div className="sticky top-0 z-40 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open admin menu"
          className="rounded-full p-2 transition hover:bg-slate-100"
        >
          <Menu className="h-6 w-6" aria-hidden />
        </button>
        <span className="flex items-center gap-2.5">
          <Logo variant="dark" className="h-8 w-auto" />
          <span className="rounded-md bg-admin-indigo px-1.5 py-0.5 font-sans text-[10px] font-bold tracking-widest text-white uppercase">
            Admin
          </span>
        </span>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <div className="absolute inset-0 bg-obsidian/55" onClick={() => setMobileOpen(false)} />
          <aside className="absolute top-0 left-0 h-full w-72 bg-white shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close admin menu"
              className="absolute top-3 right-3 rounded-full p-2 transition hover:bg-slate-100"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 hidden h-16 items-center justify-between border-b border-slate-200 bg-white/85 px-8 backdrop-blur lg:flex">
          <div>
            <h1 className="font-display text-xl leading-tight font-semibold text-slate-900">
              {currentNav?.label ?? 'Dashboard'}
            </h1>
            <p className="text-xs text-slate-400">{BRAND_NAME} Admin Portal</p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-admin-indigo hover:text-admin-indigo"
            >
              <Store className="h-4 w-4" aria-hidden /> View Storefront
            </Link>
            {user && (
              <div className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-white py-1.5 pr-4 pl-1.5 shadow-sm">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-admin-indigo font-display text-sm font-bold text-white" aria-hidden>
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="leading-tight">
                  <span className="block text-sm font-bold text-slate-800">{user.name}</span>
                  <span className="block text-[11px] text-slate-400 capitalize">{user.role}</span>
                </span>
              </div>
            )}
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Suspense
            fallback={
              <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="Loading page">
                <Loader2 className="h-8 w-8 animate-spin text-admin-indigo" aria-hidden />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
