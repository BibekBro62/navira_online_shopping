import { create } from 'zustand';

import type { User } from '@/types/api';

interface AuthState {
  user: User | null;
  /** True until the bootstrap /auth/me probe settles (avoids auth flicker). */
  isBootstrapping: boolean;
  setUser: (user: User | null) => void;
  setBootstrapped: () => void;
  clearUser: () => void;
}

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  isBootstrapping: true,
  setUser: (user) => set({ user, isBootstrapping: false }),
  setBootstrapped: () => set({ isBootstrapping: false }),
  clearUser: () => set({ user: null, isBootstrapping: false }),
}));
