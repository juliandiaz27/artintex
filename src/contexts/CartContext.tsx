import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Producto } from '../types/producto';

export interface CartLine {
  producto: Producto;
  cantidad: number;
}

interface CartContextValue {
  items: CartLine[];
  total: number;
  count: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  addItem: (producto: Producto, cantidad?: number, openDrawer?: boolean) => void;
  setCantidad: (productoId: string, cantidad: number) => void;
  removeItem: (productoId: string) => void;
  clearCart: () => void;
}

const STORAGE_KEY = 'at-cart-v1';

const CartContext = createContext<CartContextValue | null>(null);

function loadStored(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as CartLine[];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartLine[]>(() =>
    typeof window !== 'undefined' ? loadStored() : []
  );
  const [isOpen, setIsOpen] = useState(false);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);
  const toggleCart = useCallback(() => setIsOpen((o) => !o), []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCart();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, closeCart]);

  const addItem = useCallback((producto: Producto, cantidad = 1, openDrawer = true) => {
    setItems((prev) => {
      const idx = prev.findIndex((l) => l.producto.id === producto.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], cantidad: next[idx].cantidad + cantidad };
        return next;
      }
      return [...prev, { producto, cantidad }];
    });
    if (openDrawer) setIsOpen(true);
  }, []);

  const setCantidad = useCallback((productoId: string, cantidad: number) => {
    if (cantidad <= 0) {
      setItems((prev) => prev.filter((l) => l.producto.id !== productoId));
      return;
    }
    setItems((prev) =>
      prev.map((l) =>
        l.producto.id === productoId ? { ...l, cantidad } : l
      )
    );
  }, []);

  const removeItem = useCallback((productoId: string) => {
    setItems((prev) => prev.filter((l) => l.producto.id !== productoId));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const total = useMemo(
    () => items.reduce((s, l) => s + l.producto.precio * l.cantidad, 0),
    [items]
  );

  const count = useMemo(
    () => items.reduce((s, l) => s + l.cantidad, 0),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      total,
      count,
      isOpen,
      openCart,
      closeCart,
      toggleCart,
      addItem,
      setCantidad,
      removeItem,
      clearCart,
    }),
    [
      items,
      total,
      count,
      isOpen,
      openCart,
      closeCart,
      toggleCart,
      addItem,
      setCantidad,
      removeItem,
      clearCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart debe usarse dentro de CartProvider');
  return ctx;
}
