// SPEC: buying B2-B5 and tracking T1-T5.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { Order, Status } from "../app/jastip/_lib/orderTypes";
import {
  STEPS, advanceStatus, breakdown, confirmReceipt, markPurchase, refundAmount, shoppingList,
} from "../app/jastip/_lib/rules";
import { NOW, line, order } from "./helpers";

const target = { tripId: "t1", itemId: "shirt", size: "M" };
const hat = (over = {}) => line({ itemId: "hat", name: "Hat", size: "", ...over });
const withTotals = (lines: Order["lines"], over: Partial<Order> = {}) =>
  order({ lines, totals: breakdown(lines), ...over });

describe("B2 combined shopping list", () => {
  test("same item and size are added up across orders", () => {
    const rows = shoppingList(
      [order({ id: "a", lines: [line({ qty: 2 })] }), order({ id: "b" })],
      "t1",
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].qty, 3);
    assert.deepEqual(rows[0].orderIds, ["a", "b"]);
  });
  test("different sizes and items are separate rows", () => {
    const rows = shoppingList([order({ lines: [line(), line({ size: "S" }), hat()] })], "t1");
    assert.equal(rows.length, 3);
  });
  test("pending, bought and sold-out are separate rows", () => {
    const rows = shoppingList(
      (["pending", "bought", "soldOut"] as const).map((state, i) => order({ id: `o${i}`, lines: [line({ state })] })),
      "t1",
    );
    assert.deepEqual(rows.map((r) => [r.state, r.qty]), [["pending", 1], ["bought", 1], ["soldOut", 1]]);
  });
  test("other trips are left out", () => assert.deepEqual(shoppingList([order({ tripId: "t2" })], "t1"), []));
});

describe("B3 marking bought", () => {
  for (const receipt of [undefined, ""]) {
    test(`receipt ${JSON.stringify(receipt)} is refused`, () => {
      assert.throws(() => markPurchase([order()], target, "bought", NOW, receipt));
    });
  }
  test("applies to every pending unit in the row, and only that row", () => {
    const next = markPurchase(
      [order({ id: "a", lines: [line({ qty: 2 }), line({ size: "S" }), hat()] }), order({ id: "b" }),
        order({ id: "c", tripId: "t2" })],
      target, "bought", NOW + 1, "r1",
    );
    assert.deepEqual(next[0].lines.map((l) => l.state), ["bought", "pending", "pending"]);
    assert.equal(next[1].lines[0].state, "bought");
    assert.equal(next[1].lines[0].receiptId, "r1");
    assert.equal(next[2].lines[0].state, "pending");
    assert.equal(next[2].status, "paid");
  });
  test("an order placed later starts pending and forms its own row", () => {
    const bought = markPurchase([order({ id: "a" })], target, "bought", NOW, "r1");
    const rows = shoppingList([...bought, order({ id: "b" })], "t1");
    assert.deepEqual(rows.map((r) => r.state), ["pending", "bought"]);
  });
  test("a second receipt does not replace the first", () => {
    const first = markPurchase([order({ id: "a" })], target, "bought", NOW, "r1");
    const second = markPurchase([...first, order({ id: "b" })], target, "bought", NOW, "r2");
    assert.deepEqual(second.map((o) => o.lines[0].receiptId), ["r1", "r2"]);
  });
});

describe("B4 bought and sold-out are final", () => {
  for (const state of ["bought", "soldOut"] as const) {
    for (const outcome of ["bought", "soldOut"] as const) {
      test(`${state} cannot become ${outcome}`, () => {
        assert.throws(() => markPurchase([order({ status: "purchasing", lines: [line({ state })] })], target, outcome, NOW, "r"));
      });
    }
  }
});

describe("B5 refunds", () => {
  test("nothing sold out means no refund", () => assert.equal(refundAmount(order()), 0));

  test("partial: price + fee + duty + service fee, never delivery", () => {
    const o = withTotals([line({ state: "soldOut" }), hat({ state: "bought", price: 50_000 })]);
    // Service paid 3_600 on 180_000; 1_300 on the remaining 65_000.
    assert.equal(refundAmount(o), 100_000 + 15_000 + 20_000 + 2_300);
  });

  // Base 25 + 24 = 49: fee paid 1. On the remaining 24 it is 0, on the remaining 25 it is 1.
  for (const [sold, refund] of [["shirt", 25 + 5 + 1], ["hat", 24 + 5 + 0]] as const) {
    test(`partial with service fee rounding: ${sold} sold out refunds ${refund}`, () => {
      const lines = [line({ price: 25, fee: 0 }), hat({ price: 24, fee: 0 })].map((l) =>
        l.itemId === sold ? { ...l, state: "soldOut" as const } : l,
      );
      // duty paid 10 (9.8); on 24 it is 5, on 25 it is 5.
      assert.equal(refundAmount(withTotals(lines)), refund);
    });
  }

  // goods 7 + 6 = 13: duty paid 3; duty on the remaining 6 is 1, on the remaining 7 is 1.
  for (const [sold, refund] of [["shirt", 7 + 2], ["hat", 6 + 2]] as const) {
    test(`partial with rounding: ${sold} sold out refunds ${refund}`, () => {
      const lines = [line({ price: 7, fee: 0 }), hat({ price: 6, fee: 0 })].map((l) =>
        l.itemId === sold ? { ...l, state: "soldOut" as const } : l,
      );
      assert.equal(refundAmount(withTotals(lines)), refund);
    });
  }

  // The amounts P2-P4 charge, in whole-number arithmetic.
  const charged = (lines: Order["lines"]) => {
    const goods = lines.reduce((n, l) => n + l.price * l.qty, 0);
    const fee = lines.reduce((n, l) => n + l.fee * l.qty, 0);
    return goods + fee + Math.floor((goods + 2) / 5) + Math.floor((goods + fee + 25) / 50);
  };

  test("refund plus what is still charged equals what was paid, for every subset", () => {
    const values = [1, 12, 13, 24, 25, 26, 37, 38, 74, 75];
    for (const a of values) {
      for (const b of values) {
        for (const fee of [0, 1, 12, 13]) {
          for (let mask = 1; mask < 7; mask++) {
            const lines = [a, b, 25].map((price, i) =>
              line({ itemId: `i${i}`, price, fee, state: mask & (1 << i) ? "soldOut" : "bought" }),
            );
            const o = withTotals(lines);
            const kept = lines.filter((l) => l.state !== "soldOut");
            const label = `prices ${a},${b},25 fee ${fee} mask ${mask}`;
            assert.equal(o.totals.total, charged(lines) + o.totals.delivery, label);
            assert.equal(refundAmount(o) + charged(kept) + o.totals.delivery, o.totals.total, label);
          }
        }
      }
    }
  });

  test("selling out one line at a time: refunds grow and end at exactly the total", () => {
    const lines = [line({ itemId: "a", price: 13, fee: 12 }), line({ itemId: "b", price: 38, fee: 0 }),
      line({ itemId: "c", price: 24, fee: 1 })];
    let current = withTotals(lines);
    let previous = 0;
    for (const [i, itemId] of ["a", "b", "c"].entries()) {
      current = markPurchase([current], { tripId: "t1", itemId, size: "M" }, "soldOut", NOW)[0];
      const refund = refundAmount(current);
      assert.ok(refund > previous);
      const kept = current.lines.filter((l) => l.state !== "soldOut");
      assert.equal(current.totals.total - refund, i < 2 ? charged(kept) + current.totals.delivery : 0);
      previous = refund;
    }
  });

  describe("orders placed before the service fee (no service or serviceRate stored)", () => {
    const old = (states: ("bought" | "soldOut" | "pending")[]) =>
      order({
        lines: [line({ state: states[0] }), hat({ state: states[1], price: 50_000 })],
        totals: { goods: 150_000, fee: 30_000, duty: 30_000, delivery: 20_000, total: 230_000, weightGrams: 400, dutyRate: 0.2 },
      });
    test("nothing sold out", () => assert.equal(refundAmount(old(["pending", "pending"])), 0));
    test("partial refund has no service fee part", () => {
      assert.equal(refundAmount(old(["soldOut", "bought"])), 100_000 + 15_000 + 20_000);
      assert.equal(refundAmount(old(["bought", "soldOut"])), 50_000 + 15_000 + 10_000);
    });
    test("full refund is the stored total", () => assert.equal(refundAmount(old(["soldOut", "soldOut"])), 230_000));
    test("can still be bought, sold out and refunded", () => {
      const next = markPurchase([old(["pending", "pending"])], target, "soldOut", NOW)[0];
      assert.equal(next.status, "purchasing");
      assert.equal(refundAmount(next), 135_000);
      assert.ok(!("service" in next.totals));
    });
  });

  test("delivery is refunded only when every line is sold out: refund equals total, order cancelled", () => {
    const start = withTotals([line(), hat()]);
    const one = markPurchase([start], target, "soldOut", NOW)[0];
    assert.equal(one.status, "purchasing");
    assert.equal(refundAmount(one), 137_300);
    const both = markPurchase([one], { tripId: "t1", itemId: "hat", size: "" }, "soldOut", NOW + 5)[0];
    assert.equal(both.status, "cancelled");
    assert.equal(refundAmount(both), start.totals.total);
    assert.deepEqual(both.history.at(-1), { status: "cancelled", at: NOW + 5 });
  });

  test("bought + sold out is not a cancellation", () => {
    const start = withTotals([line(), hat({ state: "bought" })], { status: "purchasing" });
    assert.equal(markPurchase([start], target, "soldOut", NOW)[0].status, "purchasing");
  });
});

describe("T1-T5 status transitions", () => {
  const done = (status: Status) => order({ status, lines: [line({ state: "bought" })] });
  const ALL: Status[] = ["paid", "purchasing", "in_transit", "arrived", "shipped", "received", "cancelled"];

  test("T1 status order", () => assert.deepEqual(STEPS, ALL.slice(0, 6)));

  for (const [from, to] of [["paid", "purchasing"], ["purchasing", "in_transit"], ["in_transit", "arrived"], ["arrived", "shipped"]] as const) {
    test(`T2 traveller: ${from} -> ${to}, with the date recorded`, () => {
      const next = advanceStatus(done(from), NOW + 9);
      assert.equal(next.status, to);
      assert.deepEqual(next.history.at(-1), { status: to, at: NOW + 9 });
    });
  }
  for (const status of ["shipped", "received", "cancelled"] as const) {
    test(`T2/T5 traveller cannot advance from ${status}`, () => assert.throws(() => advanceStatus(done(status), NOW)));
  }
  for (const status of ALL) {
    if (status === "shipped") {
      test("T4 a shipped order can be confirmed", () => assert.equal(confirmReceipt(done(status), NOW).status, "received"));
    } else {
      test(`T4 ${status} cannot be confirmed`, () => assert.throws(() => confirmReceipt(done(status), NOW)));
    }
  }
  test("T4 only once", () => assert.throws(() => confirmReceipt(confirmReceipt(done("shipped"), NOW), NOW)));

  test("T2 buying a line moves a paid order to purchasing, once", () => {
    const first = markPurchase([order({ lines: [line(), hat()] })], target, "bought", NOW, "r")[0];
    assert.equal(first.status, "purchasing");
    const second = markPurchase([first], { tripId: "t1", itemId: "hat", size: "" }, "bought", NOW, "r2")[0];
    assert.equal(second.history.filter((h) => h.status === "purchasing").length, 1);
  });

  test("T3 one pending line blocks in transit", () => {
    const o = order({ status: "purchasing", lines: [line({ state: "bought" }), hat()] });
    assert.throws(() => advanceStatus(o, NOW));
  });
  test("T3 bought and sold-out lines do not block", () => {
    const o = order({ status: "purchasing", lines: [line({ state: "bought" }), hat({ state: "soldOut" })] });
    assert.equal(advanceStatus(o, NOW).status, "in_transit");
  });

  test("T5 a cancelled order is not touched by buying", () => {
    const cancelled = order({ status: "cancelled" });
    assert.throws(() => markPurchase([cancelled], target, "bought", NOW, "r"));
    assert.equal(markPurchase([cancelled, order({ id: "b" })], target, "bought", NOW, "r")[0], cancelled);
  });
});
