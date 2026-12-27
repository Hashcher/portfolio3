// What the customer has chosen but not yet paid for, kept in this browser.
import { useMemo, useSyncExternalStore } from "react";

export interface CartLine {
  tripId: string;
  itemId: string;
  size: string; // "" when the item has no sizes
  qty: number;
}

const KEY = "jastip:cart:v1";
const listeners = new Set<() => void>();

function readRaw(): string {
  try {
    return localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function parse(raw: string): CartLine[] {
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter(
      (l): l is CartLine =>
        !!l &&
        typeof l.tripId === "string" &&
        typeof l.itemId === "string" &&
        typeof l.size === "string" &&
        Number.isInteger(l.qty) &&
        l.qty > 0,
    );
  } catch {
    return [];
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** null during server render and hydration. */
export function useCart(): CartLine[] | null {
  const raw = useSyncExternalStore<string | null>(subscribe, readRaw, () => null);
  return useMemo(() => (raw === null ? null : parse(raw)), [raw]);
}

/** Units of an item already chosen, across all sizes. maxQty limits this total. */
export const qtyInCart = (lines: CartLine[], tripId: string, itemId: string) =>
  lines.reduce((sum, l) => (l.tripId === tripId && l.itemId === itemId ? sum + l.qty : sum), 0);

export const readCart = () => parse(readRaw());

// Throws if the browser refuses the write.
export function writeCart(lines: CartLine[]) {
  localStorage.setItem(KEY, JSON.stringify(lines));
  listeners.forEach((l) => l());
}

const sameLine = (a: Omit<CartLine, "qty">, b: Omit<CartLine, "qty">) =>
  a.tripId === b.tripId && a.itemId === b.itemId && a.size === b.size;

/** Adds to the matching item and size. */
export function addToCart(line: CartLine) {
  const lines = readCart();
  writeCart(
    lines.some((l) => sameLine(l, line))
      ? lines.map((l) => (sameLine(l, line) ? { ...l, qty: l.qty + line.qty } : l))
      : [...lines, line],
  );
}

/** Sets a line's quantity; 0 or less removes it. The caller enforces the maximum. */
export function setCartQty(line: Omit<CartLine, "qty">, qty: number) {
  const lines = readCart();
  writeCart(
    qty > 0
      ? lines.map((l) => (sameLine(l, line) ? { ...l, qty: Math.floor(qty) } : l))
      : lines.filter((l) => !sameLine(l, line)),
  );
}

export const clearTripCart = (tripId: string) => writeCart(readCart().filter((l) => l.tripId !== tripId));
