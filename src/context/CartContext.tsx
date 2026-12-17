import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CartItem, Product } from '../types/index.ts';

const STORAGE_KEY = 'mh_motor_cart_v1';
export const GST_RATE = 0.18;
export const FREE_SHIPPING_THRESHOLD_INR = 10000;
export const STANDARD_SHIPPING_INR = 250;

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

interface CartContextValue {
  items: CartItem[];
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addItem: (product: Product, quantity?: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  removeItem: (productId: number) => void;
  clearCart: () => void;
  itemCount: number;
  subtotalInr: number;
  gstInr: number;
  shippingInr: number;
  totalInr: number;
  gstRatePercent: number;
  freeShippingThresholdInr: number;
  standardShippingInr: number;
}

const CartContext = createContext<CartContextValue | null>(null);

function readStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.productId === 'number' &&
        typeof item.quantity === 'number' &&
        item.quantity > 0 &&
        typeof item.unitPriceInr === 'number'
    );
  } catch {
    return [];
  }
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(() => readStoredCart());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pricingRules, setPricingRules] = useState({
    gstRatePercent: 18,
    freeShippingThresholdInr: FREE_SHIPPING_THRESHOLD_INR,
    standardShippingInr: STANDARD_SHIPPING_INR,
  });

  useEffect(() => {
    let active = true;
    fetch('/api/payments/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setPricingRules({
          gstRatePercent:
            typeof data.gstRatePercent === 'number' ? data.gstRatePercent : 18,
          freeShippingThresholdInr:
            typeof data.freeShippingThresholdInr === 'number'
              ? data.freeShippingThresholdInr
              : FREE_SHIPPING_THRESHOLD_INR,
          standardShippingInr:
            typeof data.standardShippingInr === 'number'
              ? data.standardShippingInr
              : STANDARD_SHIPPING_INR,
        });
      })
      .catch(() => {
        // Keep safe defaults
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors in restricted iframe modes
    }
  }, [items]);

  const addItem = useCallback((product: Product, quantity = 1) => {
    const qtyToAdd = Math.max(1, Math.min(500, Math.floor(quantity)));
    if (product.availability === 'out_of_stock' || product.unitPriceInr <= 0) {
      return;
    }

    setItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id
            ? {
                ...i,
                quantity: Math.min(500, i.quantity + qtyToAdd),
                unitPriceInr: product.unitPriceInr,
                imageUrl: product.images[0]?.imageUrl || i.imageUrl,
              }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          sku: product.sku,
          brand: product.brand,
          unitPriceInr: product.unitPriceInr,
          imageUrl: product.images[0]?.imageUrl || null,
          isSampleData: product.isSampleData,
          quantity: qtyToAdd,
        },
      ];
    });
  }, []);

  const updateQuantity = useCallback((productId: number, quantity: number) => {
    const clamped = Math.floor(quantity);
    if (clamped <= 0) {
      setItems((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.productId === productId ? { ...i, quantity: Math.min(500, clamped) } : i
      )
    );
  }, []);

  const removeItem = useCallback((productId: number) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totals = useMemo(() => {
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotalInr = items.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0);
    const gstInr = Math.round(subtotalInr * (pricingRules.gstRatePercent / 100));
    const shippingInr =
      items.length === 0
        ? 0
        : subtotalInr >= pricingRules.freeShippingThresholdInr
          ? 0
          : pricingRules.standardShippingInr;
    const totalInr = subtotalInr + gstInr + shippingInr;
    return { itemCount, subtotalInr, gstInr, shippingInr, totalInr };
  }, [items, pricingRules]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      drawerOpen,
      setDrawerOpen,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      ...totals,
      ...pricingRules,
    }),
    [items, drawerOpen, addItem, updateQuantity, removeItem, clearCart, totals, pricingRules]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
