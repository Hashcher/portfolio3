// Orders, receipts and delivery details in localStorage, on top of ./rules.
import { useMemo, useSyncExternalStore } from "react";
import { clearTripCart, readCart, writeCart } from "./cart";
import type { Delivery, Order, PaymentMethod } from "./orderTypes";
import { advanceStatus, confirmReceipt, createOrder, markPurchase } from "./rules";
import { newId } from "./store";
import type { Item, Trip } from "./types";

const KEY = "jastip:orders:v1";
const DELIVERY_KEY = "jastip:delivery:v1";
const listeners = new Set<() => void>();

export interface OrderData {
  orders: Order[];
  receipts: Record<string, string>; // receiptId -> photo data URL
}

const readRaw = (key: string) => () => {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
};

function parse(raw: string): OrderData {
  try {
    const value = JSON.parse(raw);
    return {
      orders: Array.isArray(value?.orders) ? value.orders : [],
      receipts: value?.receipts ?? {},
    };
  } catch {
    return { orders: [], receipts: {} };
  }
}

export const readOrders = () => parse(readRaw(KEY)());

// Throws if the browser refuses the write, leaving stored data unchanged.
function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function useRaw(key: string): string | null {
  return useSyncExternalStore<string | null>(subscribe, readRaw(key), () => null);
}

/** null during server render and hydration. */
export function useOrders(): OrderData | null {
  const raw = useRaw(KEY);
  return useMemo(() => (raw === null ? null : parse(raw)), [raw]);
}

/** Pays for this trip's cart lines. Throws only if storage refuses the write. */
export function placeOrder(input: { trip: Trip; items: Item[]; delivery: Delivery; payment: PaymentMethod }) {
  const data = readOrders();
  const result = createOrder({
    ...input,
    cart: readCart(),
    orders: data.orders,
    now: Date.now(),
    id: `TTP-${newId().toUpperCase()}`,
  });
  if (result.ok) {
    // Cart first: if either write fails there is no order, so paying again is safe.
    const cart = readCart();
    clearTripCart(input.trip.id);
    try {
      write(KEY, { ...data, orders: [...data.orders, result.order] });
    } catch (error) {
      writeCart(cart);
      throw error;
    }
  }
  return result;
}

/** receipt is a photo data URL, required when outcome is "bought". */
export function recordPurchase(
  target: { tripId: string; itemId: string; size: string },
  outcome: "bought" | "soldOut",
  receipt?: string,
) {
  const data = readOrders();
  const receiptId = receipt ? newId() : undefined;
  const orders = markPurchase(data.orders, target, outcome, Date.now(), receiptId);
  const receipts = receiptId ? { ...data.receipts, [receiptId]: receipt! } : data.receipts;
  write(KEY, { orders, receipts });
}

function update(orderId: string, change: (order: Order, now: number) => Order) {
  const data = readOrders();
  if (!data.orders.some((o) => o.id === orderId)) throw new Error("Order not found.");
  write(KEY, { ...data, orders: data.orders.map((o) => (o.id === orderId ? change(o, Date.now()) : o)) });
}

export const advanceOrder = (orderId: string) => update(orderId, advanceStatus);
export const receiveOrder = (orderId: string) => update(orderId, confirmReceipt);

const EMPTY_DELIVERY: Delivery = { name: "", phone: "", address: "", city: "", postalCode: "" };

export function useDelivery(): Delivery | null {
  const raw = useRaw(DELIVERY_KEY);
  return useMemo(() => {
    if (raw === null) return null;
    try {
      return { ...EMPTY_DELIVERY, ...JSON.parse(raw || "{}") };
    } catch {
      return EMPTY_DELIVERY;
    }
  }, [raw]);
}

export const saveDelivery = (delivery: Delivery) => write(DELIVERY_KEY, delivery);
