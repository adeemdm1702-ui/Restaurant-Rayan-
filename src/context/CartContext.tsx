import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { MAX_ORDER_ITEMS, MAX_QTY_PER_ITEM } from '../constants/restaurant';
import type { CartItem, DailyMenu } from '../types';
import { getAlgiersDateKey } from '../utils/algiersTime';

interface CartContextValue {
  items: CartItem[];
  isDrawerOpen: boolean;
  itemCount: number;
  subtotal: number;
  hasPendingPriceItems: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (item: Omit<CartItem, 'quantity'>, quantity?: number) => void;
  incrementItem: (dishId: string) => void;
  decrementItem: (dishId: string) => void;
  removeItem: (dishId: string) => void;
  clearCart: () => void;
  syncWithTodayMenu: (menu: DailyMenu | null) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function getStorageKey(): string {
  return `rayen_cart_${getAlgiersDateKey()}`;
}

function readInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(getStorageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is CartItem =>
        Boolean(x) &&
        typeof x.dishId === 'string' &&
        typeof x.name === 'string' &&
        (typeof x.price === 'number' || (x.price === null && x.isSandwich === true)) &&
        typeof x.quantity === 'number' &&
        x.quantity >= 1
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => readInitialCart());
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(getStorageKey(), JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const addItem = useCallback((item: Omit<CartItem, 'quantity'>, quantity = 1) => {
    const safeAdd = Math.max(1, Math.min(MAX_QTY_PER_ITEM, Math.round(quantity)));
    setItems((prev) => {
      const existing = prev.find((x) => x.dishId === item.dishId);
      if (existing) {
        return prev.map((x) =>
          x.dishId === item.dishId
            ? {
                ...x,
                name: item.name,
                price: item.price,
                imageUrl: item.imageUrl,
                isSandwich: item.isSandwich,
                sandwichType: item.sandwichType,
                quantity: Math.min(MAX_QTY_PER_ITEM, x.quantity + safeAdd),
              }
            : x
        );
      }
      if (prev.length >= MAX_ORDER_ITEMS) {
        return prev;
      }
      return [...prev, { ...item, quantity: safeAdd }];
    });
  }, []);

  const incrementItem = useCallback((dishId: string) => {
    setItems((prev) =>
      prev.map((x) =>
        x.dishId === dishId
          ? { ...x, quantity: Math.min(MAX_QTY_PER_ITEM, x.quantity + 1) }
          : x
      )
    );
  }, []);

  const decrementItem = useCallback((dishId: string) => {
    setItems((prev) =>
      prev
        .map((x) =>
          x.dishId === dishId ? { ...x, quantity: x.quantity - 1 } : x
        )
        .filter((x) => x.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((dishId: string) => {
    setItems((prev) => prev.filter((x) => x.dishId !== dishId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    try {
      localStorage.removeItem(getStorageKey());
    } catch {
      // ignore
    }
  }, []);

  const syncWithTodayMenu = useCallback((menu: DailyMenu | null) => {
    if (!menu || !menu.published) return;
    setItems((prev) => {
      let changed = false;
      const next: CartItem[] = [];
      for (const item of prev) {
        // Sandwiches are always available and not stored in dailyMenus.items
        if (item.isSandwich) {
          next.push(item);
          continue;
        }
        const live = menu.items?.[item.dishId];
        if (!live || !live.available) {
          changed = true;
          continue;
        }
        if (
          live.price !== item.price ||
          live.name !== item.name ||
          live.imageUrl !== item.imageUrl
        ) {
          changed = true;
          next.push({
            ...item,
            name: live.name,
            price: live.price,
            imageUrl: live.imageUrl,
          });
        } else {
          next.push(item);
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const hasPendingPriceItems = useMemo(
    () => items.some((item) => item.isSandwich || item.price === null),
    [items]
  );

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (item.price !== null ? item.price * item.quantity : 0),
        0
      ),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        isDrawerOpen,
        itemCount,
        subtotal,
        hasPendingPriceItems,
        openDrawer,
        closeDrawer,
        addItem,
        incrementItem,
        decrementItem,
        removeItem,
        clearCart,
        syncWithTodayMenu,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
