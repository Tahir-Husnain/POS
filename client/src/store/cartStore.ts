import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Product, Customer, PaymentMethod } from '../types';

export interface CartLineItem {
  product: Product;
  quantity: number;
  price: number;
  discount: number;
  taxRate: number;
}

export interface PaymentEntry {
  method: PaymentMethod;
  amount: number;
  reference?: string;
}

interface CartState {
  items: CartLineItem[];
  customer: Customer | null;
  discountAmount: number;
  discountType: 'percentage' | 'fixed';
  notes: string;

  // Computed
  subtotal: () => number;
  taxAmount: () => number;
  totalDiscount: () => number;
  total: () => number;

  // Actions
  addItem: (product: Product) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, qty: number) => void;
  updateItemDiscount: (productId: string, discount: number) => void;
  updateItemPrice: (productId: string, price: number) => void;
  setCustomer: (customer: Customer | null) => void;
  setDiscount: (amount: number, type: 'percentage' | 'fixed') => void;
  setNotes: (notes: string) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      customer: null,
      discountAmount: 0,
      discountType: 'fixed',
      notes: '',

      subtotal: () => {
        return get().items.reduce((sum, item) => {
          return sum + (item.price - item.discount) * item.quantity;
        }, 0);
      },

      taxAmount: () => {
        return get().items.reduce((sum, item) => {
          const lineTotal = (item.price - item.discount) * item.quantity;
          return sum + lineTotal * (item.taxRate / 100);
        }, 0);
      },

      totalDiscount: () => {
        const { discountAmount, discountType } = get();
        if (discountType === 'percentage') {
          return get().subtotal() * (discountAmount / 100);
        }
        return discountAmount;
      },

      total: () => {
        const { subtotal, taxAmount, totalDiscount } = get();
        return Math.max(0, subtotal() + taxAmount() - totalDiscount());
      },

      addItem: (product) => {
        set((state) => {
          const existing = state.items.find(i => i.product.id === product.id);
          if (existing) {
            return {
              items: state.items.map(i =>
                i.product.id === product.id
                  ? { ...i, quantity: i.quantity + 1 }
                  : i
              ),
            };
          }
          return {
            items: [...state.items, {
              product,
              quantity: 1,
              price: product.price,
              discount: 0,
              taxRate: product.taxRate,
            }],
          };
        });
      },

      removeItem: (productId) =>
        set((state) => ({ items: state.items.filter(i => i.product.id !== productId) })),

      updateQuantity: (productId, qty) =>
        set((state) => ({
          items: qty <= 0
            ? state.items.filter(i => i.product.id !== productId)
            : state.items.map(i => i.product.id === productId ? { ...i, quantity: qty } : i),
        })),

      updateItemDiscount: (productId, discount) =>
        set((state) => ({
          items: state.items.map(i => i.product.id === productId ? { ...i, discount } : i),
        })),

      updateItemPrice: (productId, price) =>
        set((state) => ({
          items: state.items.map(i => i.product.id === productId ? { ...i, price } : i),
        })),

      setCustomer: (customer) => set({ customer }),
      setDiscount: (amount, type) => set({ discountAmount: amount, discountType: type }),
      setNotes: (notes) => set({ notes }),
      clearCart: () => set({ items: [], customer: null, discountAmount: 0, discountType: 'fixed', notes: '' }),
    }),
    {
      name: 'pos-cart',
      partialize: (state) => ({ items: state.items, customer: state.customer }),
    }
  )
);
