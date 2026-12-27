// Business rules from ../SPEC.md. Pure functions: no storage, no React.
import type { CartLine } from "./cart";
import { msLeft } from "./countdown";
import { comingFrom } from "./format";
import type { Delivery, LineState, Order, OrderLine, PaymentMethod, Status, Totals } from "./orderTypes";
import type { Item, Trip } from "./types";

export const DUTY_RATE = 0.2;
export const DELIVERY_PER_KG = 20000;
export const SERVICE_RATE = 0.02;

export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  bank: "Bank transfer",
  qris: "QRIS",
  ewallet: "E-wallet",
};

/** Timeline order. "cancelled" sits outside it. */
export const STEPS: Exclude<Status, "cancelled">[] = [
  "paid",
  "purchasing",
  "in_transit",
  "arrived",
  "shipped",
  "received",
];

export const STATUS_LABELS: Record<Status, string> = {
  paid: "Paid",
  purchasing: "Purchasing",
  in_transit: "In transit",
  arrived: "Arrived",
  shipped: "Shipped to you",
  received: "Received",
  cancelled: "Cancelled and refunded",
};

type Priced = Pick<OrderLine, "price" | "fee" | "weightGrams" | "qty">;

const sum = <T>(list: T[], value: (entry: T) => number) => list.reduce((total, e) => total + value(e), 0);

export function breakdown(lines: Priced[]): Totals {
  const goods = sum(lines, (l) => l.price * l.qty);
  const fee = sum(lines, (l) => l.fee * l.qty);
  const weightGrams = sum(lines, (l) => l.weightGrams * l.qty);
  const duty = Math.round(goods * DUTY_RATE);
  const delivery = lines.length === 0 ? 0 : Math.max(1, Math.ceil(weightGrams / 1000)) * DELIVERY_PER_KG;
  const service = Math.round((goods + fee) * SERVICE_RATE);
  const total = goods + fee + duty + delivery + service;
  return { goods, fee, duty, delivery, service, total, weightGrams, dutyRate: DUTY_RATE, serviceRate: SERVICE_RATE };
}

export function validateDelivery(d: Delivery): Partial<Record<keyof Delivery, string>> {
  const errors: Partial<Record<keyof Delivery, string>> = {};
  const within = (v: string, min: number, max: number) => v.trim().length >= min && v.trim().length <= max;
  if (!within(d.name, 2, 80)) errors.name = "Enter a name of 2 to 80 characters.";
  if (!/^\+?\d{8,15}$/.test(d.phone.replace(/[\s-]/g, ""))) errors.phone = "Enter a phone number of 8 to 15 digits.";
  if (!within(d.address, 10, 200)) errors.address = "Enter an address of 10 to 200 characters.";
  if (!within(d.city, 2, 80)) errors.city = "Enter a city of 2 to 80 characters.";
  if (!/^\d{5}$/.test(d.postalCode.trim())) errors.postalCode = "Enter a 5-digit postal code.";
  return errors;
}

/** Lines that still take up allowance and luggage: everything not sold out. */
const liveLines = (orders: Order[], tripId: string) =>
  orders.filter((o) => o.tripId === tripId).flatMap((o) => o.lines.filter((l) => l.state !== "soldOut"));

export const orderedQty = (orders: Order[], tripId: string, itemId: string) =>
  sum(liveLines(orders, tripId).filter((l) => l.itemId === itemId), (l) => l.qty);

export const bookedGrams = (orders: Order[], tripId: string) =>
  sum(liveLines(orders, tripId), (l) => l.weightGrams * l.qty);

/** How many more units of an item the customer may add to the cart. */
export function remainingAllowance(item: Item, cart: CartLine[], orders: Order[]): number {
  const inCart = sum(
    cart.filter((l) => l.tripId === item.tripId && l.itemId === item.id),
    (l) => l.qty,
  );
  return Math.max(0, Math.floor(item.maxQty) - inCart - orderedQty(orders, item.tripId, item.id));
}

interface CheckoutInput {
  trip: Trip;
  items: Item[]; // visible items of the trip
  cart: CartLine[]; // may include other trips
  orders: Order[];
  now: number;
}

/** The cart lines of this trip priced at current item prices. Unknown items are left out. */
export function pricedLines({ trip, items, cart }: Pick<CheckoutInput, "trip" | "items" | "cart">): OrderLine[] {
  return cart
    .filter((l) => l.tripId === trip.id)
    .flatMap((l) => {
      const item = items.find((i) => i.id === l.itemId && i.tripId === trip.id && !i.hidden);
      if (!item) return [];
      // Money is whole rupiah, also for items saved before the form required it.
      const price = Math.round(item.price);
      const fee = Math.round(item.fee);
      const { name, weightGrams } = item;
      return [{ itemId: item.id, name, size: l.size, qty: l.qty, price, fee, weightGrams, state: "pending" as const }];
    });
}

/** Why this cart cannot be paid for. Empty when it can. */
export function checkoutProblems({ trip, items, cart, orders, now }: CheckoutInput): string[] {
  const mine = cart.filter((l) => l.tripId === trip.id);
  if (mine.length === 0) return ["Your cart is empty."];
  const problems = new Set<string>();
  if (msLeft(trip.orderDeadline, now) === 0) problems.add("Orders for this trip have closed.");
  for (const line of mine) {
    const item = items.find((i) => i.id === line.itemId && i.tripId === trip.id && !i.hidden);
    if (!item) {
      problems.add("An item in your cart is no longer available. Remove it to continue.");
      continue;
    }
    if (item.sizes.length > 0 ? !item.sizes.includes(line.size) : line.size !== "") {
      problems.add(`${item.name}: that size is no longer offered.`);
    }
    const wanted = sum(mine.filter((l) => l.itemId === item.id), (l) => l.qty) + orderedQty(orders, trip.id, item.id);
    if (wanted > item.maxQty) problems.add(`${item.name}: the most you can order is ${item.maxQty}.`);
  }
  const grams = breakdown(pricedLines({ trip, items, cart })).weightGrams;
  if (bookedGrams(orders, trip.id) + grams > Math.round(trip.kgLimit * 1000)) {
    problems.add("This order is over the traveller's remaining luggage weight.");
  }
  return [...problems];
}

export function createOrder(
  input: CheckoutInput & { delivery: Delivery; payment: PaymentMethod; id: string },
): { ok: true; order: Order } | { ok: false; errors: string[] } {
  const { trip, delivery, payment, id, now } = input;
  const errors = [...checkoutProblems(input), ...Object.values(validateDelivery(delivery))];
  if (errors.length > 0) return { ok: false, errors };
  const lines = pricedLines(input);
  const d = delivery;
  return {
    ok: true,
    order: {
      id,
      tripId: trip.id,
      route: `${comingFrom(trip)} → ${trip.toCity}`,
      delivery: {
        name: d.name.trim(),
        phone: d.phone.trim(),
        address: d.address.trim(),
        city: d.city.trim(),
        postalCode: d.postalCode.trim(),
      },
      payment,
      lines,
      totals: breakdown(lines),
      status: "paid",
      history: [{ status: "paid", at: now }],
    },
  };
}

export interface ShoppingEntry {
  itemId: string;
  name: string;
  size: string;
  state: LineState;
  qty: number;
  orderIds: string[];
  receiptIds: string[];
}

export function shoppingList(orders: Order[], tripId: string): ShoppingEntry[] {
  const entries = new Map<string, ShoppingEntry>();
  for (const order of orders.filter((o) => o.tripId === tripId)) {
    for (const line of order.lines) {
      const key = JSON.stringify([line.itemId, line.size, line.state]);
      const entry = entries.get(key) ?? {
        itemId: line.itemId,
        name: line.name,
        size: line.size,
        state: line.state,
        qty: 0,
        orderIds: [],
        receiptIds: [],
      };
      entry.qty += line.qty;
      if (!entry.orderIds.includes(order.id)) entry.orderIds.push(order.id);
      if (line.receiptId && !entry.receiptIds.includes(line.receiptId)) entry.receiptIds.push(line.receiptId);
      entries.set(key, entry);
    }
  }
  const rank: Record<LineState, number> = { pending: 0, bought: 1, soldOut: 2 };
  return [...entries.values()].sort(
    (a, b) => rank[a.state] - rank[b.state] || a.name.localeCompare(b.name) || a.size.localeCompare(b.size),
  );
}

const moveTo = (order: Order, status: Status, at: number): Order => ({
  ...order,
  status,
  history: [...order.history, { status, at }],
});

/** Marks every pending unit of one item and size on a trip as bought or sold out. */
export function markPurchase(
  orders: Order[],
  target: { tripId: string; itemId: string; size: string },
  outcome: "bought" | "soldOut",
  now: number,
  receiptId?: string,
): Order[] {
  if (outcome === "bought" && !receiptId) throw new Error("A receipt is required.");
  let changed = false;
  const next = orders.map((order) => {
    if (order.tripId !== target.tripId || (order.status !== "paid" && order.status !== "purchasing")) return order;
    const hit = (l: OrderLine) => l.itemId === target.itemId && l.size === target.size && l.state === "pending";
    if (!order.lines.some(hit)) return order;
    changed = true;
    const lines = order.lines.map((l) =>
      hit(l) ? { ...l, state: outcome, ...(outcome === "bought" ? { receiptId } : {}) } : l,
    );
    const updated = { ...order, lines };
    if (lines.every((l) => l.state === "soldOut")) return moveTo(updated, "cancelled", now);
    return order.status === "paid" ? moveTo(updated, "purchasing", now) : updated;
  });
  if (!changed) throw new Error("There is nothing left to buy in this row.");
  return next;
}

/** The step the traveller can move to next, or null if there is none. */
export function nextStatus(order: Order): Status | null {
  if (order.status === "cancelled" || order.status === "shipped" || order.status === "received") return null;
  return STEPS[STEPS.indexOf(order.status) + 1];
}

export function advanceStatus(order: Order, now: number): Order {
  const next = nextStatus(order);
  if (!next) throw new Error("This order cannot be moved further.");
  if (next === "in_transit" && order.lines.some((l) => l.state === "pending")) {
    throw new Error("Mark every item as bought or sold out first.");
  }
  return moveTo(order, next, now);
}

export function confirmReceipt(order: Order, now: number): Order {
  if (order.status !== "shipped") throw new Error("Only a shipped order can be confirmed.");
  return moveTo(order, "received", now);
}

export function refundAmount(order: Order): number {
  const sold = order.lines.filter((l) => l.state === "soldOut");
  if (sold.length === 0) return 0;
  const { totals } = order;
  if (sold.length === order.lines.length) return totals.total;
  const goods = sum(sold, (l) => l.price * l.qty);
  const duty = totals.duty - Math.round((totals.goods - goods) * totals.dutyRate);
  const fee = sum(sold, (l) => l.fee * l.qty);
  // Like duty: what was paid minus what the remaining lines would cost, so rounding adds up.
  const service =
    (totals.service ?? 0) - Math.round((totals.goods - goods + totals.fee - fee) * (totals.serviceRate ?? 0));
  return goods + fee + duty + service;
}
