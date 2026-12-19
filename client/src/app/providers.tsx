import { useEffect, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Lenis from 'lenis';
import { Toaster } from 'sonner';

import { useReducedMotion } from '@/hooks/useReducedMotion';
import { gsap, ScrollTrigger } from '@/lib/gsap';
import { setLenis } from '@/lib/lenis';
import { fetchMe } from '@/services/auth.service';
import { useAuthStore } from '@/stores/auth.store';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

/**
 * App bootstrap: silent-refresh-aware auth probe (the axios interceptor will
 * exchange the refresh cookie on a 401), Lenis smooth scroll driven by the
 * GSAP ticker (single rAF loop shared with ScrollTrigger), toasts, cart.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    let cancelled = false;
    fetchMe()
      .then((user) => {
        if (!cancelled) useAuthStore.getState().setUser(user);
      })
      .catch(() => {
        if (!cancelled) useAuthStore.getState().setBootstrapped();
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setLenis(null);
      return;
    }
    const lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    setLenis(lenis);
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      setLenis(null);
    };
  }, [reducedMotion]);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {/* CartDrawer lives in the router layout (it uses useNavigate) */}
      <Toaster
        position="top-center"
        richColors
        closeButton
        toastOptions={{ style: { borderRadius: '16px' } }}
      />
    </QueryClientProvider>
  );
}

export default AppProviders;
