"use client";

import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { CartLine, Product } from "@/lib/types";

type Store = {
  cart: CartLine[];
  ready: boolean;
  favorites: string[];
  locale: "en" | "ar";
  setLocale: (locale: "en" | "ar") => void;
  toggleFavorite: (id: string) => void;
  add: (product: Product, size: string, quantity?: number) => void;
  quantity: (id: string, size: string, quantity: number) => void;
  clear: () => void;
};
const Context = createContext<Store | null>(null);
type Snapshot = {
  cart: CartLine[];
  favorites: string[];
  locale: "en" | "ar";
  ready: boolean;
};
const initial: Snapshot = {
  cart: [],
  favorites: [],
  locale: "en",
  ready: false,
};
let snapshot = initial;
const listeners = new Set<() => void>();
function update(next: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...next };
  try {
    localStorage.setItem("offform-store-v1", JSON.stringify(snapshot));
  } catch {
    /* Shopping still works when browser storage is unavailable. */
  }
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!snapshot.ready) {
    try {
      const saved = JSON.parse(
        localStorage.getItem("offform-store-v1") || "{}",
      );
      snapshot = {
        cart: Array.isArray(saved.cart)
          ? saved.cart.filter(
              (line: CartLine) =>
                line?.product?._id &&
                typeof line.product.name === "string" &&
                typeof line.product.image === "string" &&
                typeof line.product.price === "number" &&
                typeof line.size === "string" &&
                Number.isInteger(line.quantity) &&
                line.quantity > 0 &&
                line.quantity <= 10,
            )
          : [],
        favorites: Array.isArray(saved.favorites)
          ? saved.favorites.filter((id: unknown) => typeof id === "string")
          : [],
        locale: saved.locale === "ar" ? "ar" : "en",
        ready: true,
      };
    } catch {
      snapshot = { ...initial, ready: true };
    }
    listeners.forEach((notify) => notify());
  }
  return () => {
    listeners.delete(listener);
  };
}
const getSnapshot = () => snapshot;
const getServerSnapshot = () => initial;
export function StoreProvider({ children }: { children: ReactNode }) {
  const { cart, favorites, locale, ready } = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);
  function add(product: Product, size: string, count = 1) {
    const stock = product.variants.find((v) => v.size === size)?.stock || 0;
    if (!stock) return;
    const lines = snapshot.cart;
    const existing = lines.find(
      (line) => line.product._id === product._id && line.size === size,
    );
    update({
      cart: existing
        ? lines.map((line) =>
            line === existing
              ? {
                  product,
                  size,
                  quantity: Math.min(10, stock, line.quantity + count),
                }
              : line,
          )
        : [...lines, { product, size, quantity: Math.min(10, stock, count) }],
    });
  }
  return (
    <Context.Provider
      value={{
        cart,
        ready,
        favorites,
        locale,
        setLocale: (locale) => update({ locale }),
        add,
        toggleFavorite: (id) =>
          update({
            favorites: snapshot.favorites.includes(id)
              ? snapshot.favorites.filter((value) => value !== id)
              : [...snapshot.favorites, id],
          }),
        quantity: (id, size, quantity) =>
          update({
            cart: snapshot.cart
              .map((line) =>
                line.product._id === id && line.size === size
                  ? { ...line, quantity: Math.max(0, Math.min(10, quantity)) }
                  : line,
              )
              .filter((line) => line.quantity > 0),
          }),
        clear: () => update({ cart: [] }),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useStore() {
  const store = useContext(Context);
  if (!store) throw new Error("StoreProvider is required");
  return store;
}
