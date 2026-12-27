// SPEC: cart C3/C4 and checkout F3-F5.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  bookedGrams, checkoutProblems, createOrder, orderedQty, remainingAllowance,
} from "../app/jastip/_lib/rules";
import { NOW, at, cartLine, delivery, item, line, order, trip } from "./helpers";

type Input = Parameters<typeof checkoutProblems>[0];
const input = (over: Partial<Input> = {}): Input => ({
  trip: trip(), items: [item()], cart: [cartLine()], orders: [], now: NOW, ...over,
});
const allowed = (over: Partial<Input> = {}) => checkoutProblems(input(over)).length === 0;
const pay = (over: Partial<Input> = {}) =>
  createOrder({ ...input(over), delivery: delivery(), payment: "bank", id: "new" });

test("the baseline cart can be paid", () => assert.deepEqual(checkoutProblems(input()), []));

describe("C3 maxQty over all sizes, cart plus already ordered", () => {
  const earlier = (qty: number, over = {}) => order({ lines: [line({ size: "S", qty, ...over })] });
  for (const [ordered, inCart, ok] of [
    [0, 4, true], [0, 5, true], [0, 6, false], [3, 2, true], [3, 3, false], [4, 1, true], [5, 1, false],
  ] as const) {
    test(`ordered ${ordered} + cart ${inCart} of max 5 is ${ok ? "allowed" : "blocked"}`, () => {
      assert.equal(allowed({ orders: ordered ? [earlier(ordered)] : [], cart: [cartLine({ qty: inCart })] }), ok);
    });
  }
  test("sizes are added together in the cart", () => {
    assert.equal(allowed({ cart: [cartLine({ size: "S", qty: 3 }), cartLine({ size: "M", qty: 2 })] }), true);
    assert.equal(allowed({ cart: [cartLine({ size: "S", qty: 3 }), cartLine({ size: "M", qty: 3 })] }), false);
  });
  test("sold-out units give the allowance back", () => {
    const orders = [earlier(5, { state: "soldOut" })];
    assert.equal(orderedQty(orders, "t1", "shirt"), 0);
    assert.equal(allowed({ orders, cart: [cartLine({ qty: 5 })] }), true);
  });
  test("bought units still count", () => {
    assert.equal(allowed({ orders: [earlier(5, { state: "bought" })] }), false);
  });
  test("other items and other trips do not count", () => {
    const orders = [earlier(5, { itemId: "hat" }), order({ tripId: "t2", lines: [line({ qty: 5 })] })];
    assert.equal(allowed({ orders, cart: [cartLine({ qty: 5 })] }), true);
  });
  for (const [ordered, inCart, left] of [[0, 0, 5], [2, 2, 1], [2, 3, 0], [4, 3, 0]] as const) {
    test(`remaining allowance with ${ordered} ordered and ${inCart} in cart is ${left}`, () => {
      const cart = inCart ? [cartLine({ qty: inCart })] : [];
      assert.equal(remainingAllowance(item(), cart, ordered ? [earlier(ordered)] : []), left);
    });
  }
});

describe("C4 blocked carts say why", () => {
  const reasons = (over: Partial<Input>) => checkoutProblems(input(over)).join(" ");
  test("empty cart cannot be paid", () => assert.equal(allowed({ cart: [] }), false));
  test("only another trip's lines is an empty cart", () => assert.equal(allowed({ cart: [cartLine({ tripId: "t2" })] }), false));
  test("removed item", () => assert.match(reasons({ items: [] }), /no longer available/i));
  test("hidden item", () => assert.match(reasons({ items: [item({ hidden: true })] }), /no longer available/i));
  test("item with the same id on another trip", () => assert.match(reasons({ items: [item({ tripId: "t2" })] }), /no longer available/i));
  test("unknown size", () => assert.match(reasons({ cart: [cartLine({ size: "XL" })] }), /size/i));
  test("no size for a sized item", () => assert.match(reasons({ cart: [cartLine({ size: "" })] }), /size/i));
  test("a size for an item without sizes", () => assert.match(reasons({ items: [item({ sizes: [] })] }), /size/i));
  test("an item without sizes and no size is fine", () => {
    assert.equal(allowed({ items: [item({ sizes: [] })], cart: [cartLine({ size: "" })] }), true);
  });
  test("closed trip", () => assert.match(reasons({ now: at(2027, 1, 21) }), /closed/i));
  test("one bad line blocks the whole order", () => {
    assert.equal(pay({ cart: [cartLine(), cartLine({ itemId: "gone" })] }).ok, false);
  });
});

describe("F3 deadline, local time", () => {
  for (const [label, now, ok] of [
    ["the day before", at(2027, 1, 19, 12), true],
    ["00:00:00.000 of the deadline day", at(2027, 1, 20), true],
    ["23:59:59.999 of the deadline day", at(2027, 1, 20, 23, 59, 59, 999), true],
    ["00:00:00.000 the next day", at(2027, 1, 21), false],
    ["00:00:00.001 the next day", at(2027, 1, 21, 0, 0, 0, 1), false],
  ] as const) {
    test(`${label}: ${ok ? "accepted" : "refused"}`, () => assert.equal(pay({ now }).ok, ok));
  }
  for (const [deadline, lastMoment, next] of [
    ["2026-12-31", at(2026, 12, 31, 23, 59, 59, 999), at(2027, 1, 1)],
    ["2028-02-28", at(2028, 2, 28, 23, 59, 59, 999), at(2028, 2, 29)],
  ] as const) {
    test(`rollover after ${deadline}`, () => {
      const t = trip({ orderDeadline: deadline });
      assert.equal(pay({ trip: t, now: lastMoment }).ok, true);
      assert.equal(pay({ trip: t, now: next }).ok, false);
    });
  }
});

describe("F4 luggage weight", () => {
  const heavy = (weightGrams: number) => [item({ weightGrams })];
  const booked = (weightGrams: number, over = {}) => order({ lines: [line({ itemId: "other", weightGrams, ...over })] });
  for (const [grams, ok] of [[9_999, true], [10_000, true], [10_001, false]] as const) {
    test(`${grams} g against 10 kg: ${ok ? "allowed" : "refused"}`, () => assert.equal(allowed({ items: heavy(grams) }), ok));
    test(`${grams} g in total with earlier orders: ${ok ? "allowed" : "refused"}`, () => {
      assert.equal(allowed({ items: heavy(grams - 7_000), orders: [booked(7_000)] }), ok);
    });
  }
  test("quantity multiplies weight", () => {
    assert.equal(allowed({ items: heavy(2_000), cart: [cartLine({ qty: 5 })] }), true);
    assert.equal(allowed({ items: heavy(2_001), cart: [cartLine({ qty: 5 })] }), false);
  });
  test("sold-out lines do not take weight", () => {
    const orders = [booked(10_000, { state: "soldOut" })];
    assert.equal(bookedGrams(orders, "t1"), 0);
    assert.equal(allowed({ orders }), true);
  });
  test("other trips do not take weight", () => {
    assert.equal(allowed({ orders: [order({ tripId: "t2", lines: [line({ weightGrams: 10_000 })] })] }), true);
  });
  // The new-trip form accepts decimal kilograms (step="any").
  for (const [kgLimit, grams] of [[1.001, 1001], [1.005, 1005], [2.01, 2010], [4.1, 4100]] as const) {
    test(`exactly ${grams} g on a ${kgLimit} kg trip is allowed (equal is allowed)`, () => {
      assert.deepEqual(checkoutProblems(input({ trip: trip({ kgLimit }), items: heavy(grams) })), []);
    });
    test(`${grams + 1} g on a ${kgLimit} kg trip is refused`, () => {
      assert.equal(allowed({ trip: trip({ kgLimit }), items: heavy(grams + 1) }), false);
    });
  }
});

describe("F5 the created order", () => {
  test("status paid, with snapshots that later edits do not change", () => {
    const items = [item()];
    const t = trip();
    const result = pay({ items, trip: t, cart: [cartLine({ qty: 2 })] });
    assert.ok(result.ok);
    Object.assign(items[0], { name: "Changed", price: 1, fee: 1, weightGrams: 1 });
    items[0].sizes.length = 0;
    t.fromCity = "Osaka";
    const { order: o } = result;
    assert.equal(o.status, "paid");
    assert.equal(o.route, "Tokyo, Japan → Jakarta");
    assert.deepEqual(o.history, [{ status: "paid", at: NOW }]);
    assert.deepEqual(o.lines[0], {
      itemId: "shirt", name: "White shirt", size: "M", qty: 2,
      price: 100_000, fee: 15_000, weightGrams: 200, state: "pending",
    });
    assert.equal(o.totals.service, 4_600); // 2% of 230_000
    assert.equal(o.totals.total, 200_000 + 30_000 + 40_000 + 20_000 + 4_600);
  });
  test("only this trip's lines are ordered", () => {
    const result = pay({ cart: [cartLine(), cartLine({ tripId: "t2", itemId: "hat" })] });
    assert.ok(result.ok);
    assert.equal(result.order.lines.length, 1);
  });
  test("invalid delivery creates no order", () => {
    const result = createOrder({ ...input(), delivery: delivery({ postalCode: "1234" }), payment: "bank", id: "x" });
    assert.equal(result.ok, false);
  });
  test("delivery details are stored without surrounding spaces", () => {
    const result = createOrder({ ...input(), delivery: delivery({ name: "  Sari  " }), payment: "bank", id: "x" });
    assert.ok(result.ok);
    assert.equal(result.order.delivery.name, "Sari");
  });
});
