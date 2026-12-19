import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router';
import { Loader2, Lock } from 'lucide-react';

import { ErrorBoundary } from 'react-error-boundary';

import { CartDrawer } from '@/components/cart/CartDrawer';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Button } from '@/components/ui/Button';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { gsap, useGSAP } from '@/lib/gsap';
import { getLenis, scrollToTop } from '@/lib/lenis';
import { useAuthStore } from '@/stores/auth.store';

const HomePage = lazy(() => import('@/pages/HomePage').then((m) => ({ default: m.HomePage })));
const ShopPage = lazy(() => import('@/pages/ShopPage').then((m) => ({ default: m.ShopPage })));
const ProductDetailPage = lazy(() =>
  import('@/pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })),
);
const LoginPage = lazy(() => import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() =>
  import('@/pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);
const CheckoutPage = lazy(() =>
  import('@/pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })),
);
const CheckoutReturnPage = lazy(() =>
  import('@/pages/CheckoutReturnPage').then((m) => ({ default: m.CheckoutReturnPage })),
);
const AccountPage = lazy(() =>
  import('@/pages/AccountPage').then((m) => ({ default: m.AccountPage })),
);
const OrdersPage = lazy(() =>
  import('@/pages/OrdersPage').then((m) => ({ default: m.OrdersPage })),
);
const OrderDetailPage = lazy(() =>
  import('@/pages/OrderDetailPage').then((m) => ({ default: m.OrderDetailPage })),
);
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);
const AdminDashboardPage = lazy(() =>
  import('@/pages/admin/DashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
);
const AdminProductsPage = lazy(() =>
  import('@/pages/admin/ProductsPage').then((m) => ({ default: m.AdminProductsPage })),
);
const AdminProductFormPage = lazy(() =>
  import('@/pages/admin/ProductFormPage').then((m) => ({ default: m.AdminProductFormPage })),
);
const AdminOrdersPage = lazy(() =>
  import('@/pages/admin/OrdersPage').then((m) => ({ default: m.AdminOrdersPage })),
);
const AdminOrderDetailPage = lazy(() =>
  import('@/pages/admin/OrderDetailPage').then((m) => ({ default: m.AdminOrderDetailPage })),
);
const AdminCustomersPage = lazy(() =>
  import('@/pages/admin/CustomersPage').then((m) => ({ default: m.AdminCustomersPage })),
);
const AdminCustomerDetailPage = lazy(() =>
  import('@/pages/admin/CustomerDetailPage').then((m) => ({ default: m.AdminCustomerDetailPage })),
);
const AdminCouponsPage = lazy(() =>
  import('@/pages/admin/CouponsPage').then((m) => ({ default: m.AdminCouponsPage })),
);
const AdminReviewsPage = lazy(() =>
  import('@/pages/admin/ReviewsPage').then((m) => ({ default: m.AdminReviewsPage })),
);

function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="Loading page">
      <Loader2 className="h-8 w-8 animate-spin text-rust" aria-hidden />
    </div>
  );
}

function ScrollToTop() {
  const location = useLocation();
  useEffect(() => {
    if (location.hash) {
      const element = document.getElementById(location.hash.slice(1));
      if (element) {
        const lenis = getLenis();
        if (lenis) lenis.scrollTo(element, { offset: -90 });
        else element.scrollIntoView();
        return;
      }
    }
    scrollToTop();
  }, [location.pathname, location.hash]);
  return null;
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const isBootstrapping = useAuthStore((state) => state.isBootstrapping);
  const location = useLocation();

  if (isBootstrapping) return <PageLoader />;
  if (!user) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }
  return <>{children}</>;
}

function AdminGuard({ children }: { children: ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const isBootstrapping = useAuthStore((state) => state.isBootstrapping);
  const location = useLocation();

  if (isBootstrapping) return <PageLoader />;
  if (!user) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }
  if (user.role === 'customer') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-admin-canvas px-4">
        <div className="max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-indigo-50 text-admin-indigo">
            <Lock className="h-7 w-7" aria-hidden />
          </span>
          <h1 className="mt-5 font-display text-3xl font-semibold text-slate-900">Admins only</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            This area is for the Navira team. Your account ({user.email}) does not have an
            admin role.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button className="bg-admin-indigo hover:bg-admin-indigo-deep" onClick={() => window.location.assign('/')}>
              Back to Storefront
            </Button>
          </div>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

/** Thin rust scroll-progress bar pinned to the viewport top (scrubbed). */
function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useGSAP(
    () => {
      if (reducedMotion || !barRef.current) return;
      gsap.fromTo(
        barRef.current,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: { start: 0, end: 'max', scrub: 0.3 },
        },
      );
    },
    { dependencies: [reducedMotion] },
  );

  if (reducedMotion) return null;
  return (
    <div
      ref={barRef}
      aria-hidden
      className="fixed top-0 left-0 z-[70] h-[3px] w-full origin-left scale-x-0 bg-gradient-to-r from-rust via-orange-500 to-rust"
    />
  );
}

/** Soft page-enter transition (fade + rise) keyed to the route. */
function PageTransition({ children }: { children: ReactNode }) {
  const location = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion || !ref.current) return;
    gsap.fromTo(
      ref.current,
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.55, ease: 'power3.out', overwrite: 'auto' },
    );
  }, [location.pathname, reducedMotion]);

  return <div ref={ref}>{children}</div>;
}

function RootLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollToTop />
      <ScrollProgress />
      <Header />
      <main className="flex-1">
        <ErrorBoundary
          fallbackRender={({ error, resetErrorBoundary }) => (
            <div className="mx-auto max-w-xl px-4 py-28 text-center">
              <h1 className="font-display text-4xl font-semibold">Something went wrong</h1>
              <p className="mt-3 text-sm break-words text-fog">
                {error instanceof Error ? error.message : 'An unexpected error occurred.'}
              </p>
              <Button
                className="mt-7"
                onClick={() => {
                  resetErrorBoundary();
                  window.location.reload();
                }}
              >
                Try Again
              </Button>
            </div>
          )}
        >
          <PageTransition>
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </PageTransition>
        </ErrorBoundary>
      </main>
      <Footer />
      <CartDrawer />
    </div>
  );
}

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'shop', element: <ShopPage /> },
      { path: 'product/:identifier', element: <ProductDetailPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      {
        path: 'checkout',
        element: (
          <ProtectedRoute>
            <CheckoutPage />
          </ProtectedRoute>
        ),
      },
      { path: 'checkout/return', element: <CheckoutReturnPage /> },
      {
        path: 'account',
        element: (
          <ProtectedRoute>
            <AccountPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'orders',
        element: (
          <ProtectedRoute>
            <OrdersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'orders/:identifier',
        element: (
          <ProtectedRoute>
            <OrderDetailPage />
          </ProtectedRoute>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/admin',
    element: (
      <AdminGuard>
        <AdminLayout />
      </AdminGuard>
    ),
    children: [
      { index: true, element: <AdminDashboardPage /> },
      { path: 'products', element: <AdminProductsPage /> },
      { path: 'products/new', element: <AdminProductFormPage /> },
      { path: 'products/:id/edit', element: <AdminProductFormPage /> },
      { path: 'orders', element: <AdminOrdersPage /> },
      { path: 'orders/:id', element: <AdminOrderDetailPage /> },
      { path: 'customers', element: <AdminCustomersPage /> },
      { path: 'customers/:id', element: <AdminCustomerDetailPage /> },
      { path: 'coupons', element: <AdminCouponsPage /> },
      { path: 'reviews', element: <AdminReviewsPage /> },
    ],
  },
]);

export default router;
