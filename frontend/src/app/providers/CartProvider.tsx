import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '../../hooks/useAuth';
import { ApiError } from '../../services/api';
import { shoppingApi } from '../../services/shoppingApi';
import type { GuestCartStorageItem, ValidatedCartView } from '../../types/shopping';

const GUEST_CART_STORAGE_KEY = 'trendy_guest_cart';

const EMPTY_CART: ValidatedCartView = {
  items: [],
  itemCount: 0,
  subtotalRwf: 0,
  hasUnavailableItems: false,
};

function readGuestStorage(): GuestCartStorageItem[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as GuestCartStorageItem[];
    return Array.isArray(parsed)
      ? parsed.filter(
          (i) =>
            typeof i.productId === 'string' &&
            typeof i.quantity === 'number' &&
            i.quantity >= 1,
        )
      : [];
  } catch {
    return [];
  }
}

function writeGuestStorage(items: GuestCartStorageItem[]): void {
  if (items.length === 0) {
    localStorage.removeItem(GUEST_CART_STORAGE_KEY);
  } else {
    localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(items));
  }
}

export interface CartContextValue {
  cart: ValidatedCartView;
  cartCount: number;
  loading: boolean;
  error: string | null;
  addToCart: (
    productId: string,
    variantId?: string | null,
    quantity?: number,
  ) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
  getGuestRawItems: () => GuestCartStorageItem[];
  clearGuestRawItems: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, accessToken, isLoading: authLoading } = useAuth();
  const [cart, setCart] = useState<ValidatedCartView>(EMPTY_CART);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshCart = useCallback(async () => {
    if (authLoading) return;
    setLoading(true);
    setError(null);
    try {
      if (isAuthenticated && accessToken) {
        const guestItems = readGuestStorage();
        if (guestItems.length > 0) {
          const merged = await shoppingApi.mergeGuestCart(accessToken, guestItems);
          writeGuestStorage([]);
          setCart(merged.cart);
        } else {
          const data = await shoppingApi.getCart(accessToken);
          setCart(data);
        }
      } else {
        const guestItems = readGuestStorage();
        if (guestItems.length === 0) {
          setCart(EMPTY_CART);
        } else {
          const validated = await shoppingApi.validateGuestCart(guestItems);
          setCart(validated);
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load shopping cart.');
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, accessToken]);

  useEffect(() => {
    void refreshCart();
  }, [refreshCart]);

  const addToCart = useCallback(
    async (productId: string, variantId?: string | null, quantity = 1) => {
      setError(null);
      if (isAuthenticated && accessToken) {
        const updated = await shoppingApi.addCartItem(accessToken, {
          productId,
          variantId,
          quantity,
        });
        setCart(updated);
        return;
      }

      const current = readGuestStorage();
      const targetVariant = variantId ?? null;
      const idx = current.findIndex(
        (i) => i.productId === productId && (i.variantId ?? null) === targetVariant,
      );
      const next = [...current];
      if (idx >= 0) {
        next[idx] = {
          ...next[idx],
          quantity: Math.min(50, next[idx].quantity + quantity),
        };
      } else {
        next.push({ productId, variantId: targetVariant, quantity });
      }

      const validated = await shoppingApi.validateGuestCart(next);
      const targetLine = validated.items.find(
        (i) => i.productId === productId && (i.variantId ?? null) === targetVariant,
      );
      if (targetLine && !targetLine.isPurchasable) {
        throw new Error(targetLine.unavailableReason ?? 'Item is unavailable.');
      }

      writeGuestStorage(next);
      setCart(validated);
    },
    [isAuthenticated, accessToken],
  );

  const updateQuantity = useCallback(
    async (itemId: string, quantity: number) => {
      setError(null);
      const safeQty = Math.max(1, Math.min(50, quantity));
      if (isAuthenticated && accessToken) {
        const updated = await shoppingApi.updateCartItem(accessToken, itemId, safeQty);
        setCart(updated);
        return;
      }

      const current = readGuestStorage();
      const next = current.map((item) =>
        `${item.productId}:${item.variantId ?? 'base'}` === itemId
          ? { ...item, quantity: safeQty }
          : item,
      );
      writeGuestStorage(next);
      const validated =
        next.length > 0 ? await shoppingApi.validateGuestCart(next) : EMPTY_CART;
      setCart(validated);
    },
    [isAuthenticated, accessToken],
  );

  const removeItem = useCallback(
    async (itemId: string) => {
      setError(null);
      if (isAuthenticated && accessToken) {
        const updated = await shoppingApi.removeCartItem(accessToken, itemId);
        setCart(updated);
        return;
      }

      const current = readGuestStorage();
      const next = current.filter(
        (item) => `${item.productId}:${item.variantId ?? 'base'}` !== itemId,
      );
      writeGuestStorage(next);
      const validated =
        next.length > 0 ? await shoppingApi.validateGuestCart(next) : EMPTY_CART;
      setCart(validated);
    },
    [isAuthenticated, accessToken],
  );

  const clearCart = useCallback(async () => {
    setError(null);
    if (isAuthenticated && accessToken) {
      const updated = await shoppingApi.clearCart(accessToken);
      setCart(updated);
      return;
    }
    writeGuestStorage([]);
    setCart(EMPTY_CART);
  }, [isAuthenticated, accessToken]);

  const getGuestRawItems = useCallback(() => readGuestStorage(), []);
  const clearGuestRawItems = useCallback(() => {
    writeGuestStorage([]);
    setCart(EMPTY_CART);
  }, []);

  return (
    <CartContext.Provider
      value={{
        cart,
        cartCount: cart.itemCount,
        loading,
        error,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        refreshCart,
        getGuestRawItems,
        clearGuestRawItems,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider.');
  }
  return ctx;
}
