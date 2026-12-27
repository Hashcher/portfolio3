// Shared fixtures and a fake browser for the spec tests.
import * as nodeModule from "node:module";
import type { CartLine } from "../app/jastip/_lib/cart";
import type { Delivery, Order, OrderLine } from "../app/jastip/_lib/orderTypes";
import type { Item, Trip } from "../app/jastip/_lib/types";

/** localStorage stand-in. Add a key to `refuse` to make writes to it throw. */
export class FakeStorage {
  map = new Map<string, string>();
  refuse = new Set<string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.refuse.has(key)) throw new Error("QuotaExceededError");
    this.map.set(key, String(value));
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  clear() {
    this.map.clear();
    this.refuse.clear();
  }
}

export function fakeBrowser() {
  const storage = new FakeStorage();
  const window = { location: { hash: "" }, addEventListener() {}, removeEventListener() {} };
  Object.assign(globalThis, { localStorage: storage, window });
  return { storage, window };
}

// @types/node 20 does not declare registerHooks yet.
type Next = (specifier: string, context: unknown) => { url: string; shortCircuit?: boolean };
type Resolve = (specifier: string, context: unknown, next: Next) => ReturnType<Next>;
const { registerHooks } = nodeModule as unknown as { registerHooks: (hooks: { resolve: Resolve }) => void };

/**
 * Replaces "react" so the storage hooks can be called as plain functions.
 * Must run before the app module is imported (use `await import`).
 */
export function stubReact() {
  const source = `
    export const useSyncExternalStore = (_subscribe, snapshot) => snapshot();
    export const useMemo = (make) => make();
    export const useEffect = () => {};
    export const useState = (v) => [v, () => {}];
  `;
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "react") {
        return { url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true };
      }
      return nextResolve(specifier, context);
    },
  });
}

/** Local time, not UTC. */
export const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0, ms = 0) =>
  new Date(y, m - 1, d, h, min, s, ms).getTime();

export const NOW = at(2027, 1, 10, 12);

export const trip = (over: Partial<Trip> = {}): Trip => ({
  id: "t1",
  fromCity: "Tokyo",
  fromCountry: "Japan",
  toCity: "Jakarta",
  returnDate: "2027-02-01",
  orderDeadline: "2027-01-20",
  kgLimit: 10,
  createdAt: 0,
  ...over,
});

export const item = (over: Partial<Item> = {}): Item => ({
  id: "shirt",
  tripId: "t1",
  name: "White shirt",
  photo: "",
  price: 100_000,
  fee: 15_000,
  weightGrams: 200,
  sizes: ["S", "M"],
  maxQty: 5,
  hidden: false,
  ...over,
});

export const cartLine = (over: Partial<CartLine> = {}): CartLine => ({
  tripId: "t1",
  itemId: "shirt",
  size: "M",
  qty: 1,
  ...over,
});

export const delivery = (over: Partial<Delivery> = {}): Delivery => ({
  name: "Sari Dewi",
  phone: "+62 812-3456-7890",
  address: "Jalan Melati No. 12",
  city: "Jakarta",
  postalCode: "12345",
  ...over,
});

export const line = (over: Partial<OrderLine> = {}): OrderLine => ({
  itemId: "shirt",
  name: "White shirt",
  size: "M",
  qty: 1,
  price: 100_000,
  fee: 15_000,
  weightGrams: 200,
  state: "pending",
  ...over,
});

export const order = (over: Partial<Order> = {}): Order => ({
  id: "o1",
  tripId: "t1",
  route: "Tokyo, Japan → Jakarta",
  delivery: delivery(),
  payment: "qris",
  lines: [line()],
  totals: { goods: 100_000, fee: 15_000, duty: 20_000, delivery: 20_000, service: 2_300, total: 157_300, weightGrams: 200, dutyRate: 0.2, serviceRate: 0.02 },
  status: "paid",
  history: [{ status: "paid", at: NOW }],
  ...over,
});
