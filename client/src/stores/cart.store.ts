import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Client cart (UX convenience, persisted to localStorage). The server is the
 * authority: every preview/checkout re-prices from MongoDB and re-checks
 * stock, so stale snapshots here only affect display until revalidation.
 */
export interface CartLine {
  productId: string;
  sku: string;
  quantity: number;
  productName: string;
  imageUrl: string;
  size: string;
  colorName: string;
  colorHex: string;
  unitPrice: number; // paisa, snapshot at add-time (server re-prices)
  maxStock: number;
}

interface CartState {
  items: CartLine[];
  addItem: (line: Omit<CartLine, 'quantity'>, quantity?: number) => void;
  removeItem: (productId: string, sku: string) => void;
  updateQuantity: (productId: string, sku: string, quantity: number) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      addItem: (line, quantity = 1) =>
        set((state) => {
          const existing = state.items.find(
            (item) => item.productId === line.productId && item.sku === line.sku,
          );
          if (existing) {
            return {
              items: state.items.map((item) =>
                item === existing
                  ? {
                      ...item,
                      quantity: Math.min(item.maxStock, item.quantity + quantity),
                      maxStock: line.maxStock,
                      unitPrice: line.unitPrice,
                    }
                  : item,
              ),
            };
          }
          return {
            items: [
              ...state.items,
              { ...line, quantity: Math.max(1, Math.min(line.maxStock, quantity)) },
            ],
          };
        }),
      removeItem: (productId, sku) =>
        set((state) => ({
          items: state.items.filter(
            (item) => !(item.productId === productId && item.sku === sku),
          ),
        })),
      updateQuantity: (productId, sku, quantity) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.productId === productId && item.sku === sku
              ? { ...item, quantity: Math.max(1, Math.min(item.maxStock, quantity)) }
              : item,
          ),
        })),
      clearCart: () => set({ items: [] }),
    }),
    {
      name: 'navira-cart',
      partialize: (state) => ({ items: state.items }),
    },
  ),
);

export function selectCartCount(state: CartState): number {
  return state.items.reduce((sum, item) => sum + item.quantity, 0);
}

export function selectCartSubtotal(state: CartState): number {
  return state.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
}
