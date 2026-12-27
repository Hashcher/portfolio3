// SPEC: price breakdown P1-P5 and delivery details D1-D3.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { breakdown, createOrder, validateDelivery } from "../app/jastip/_lib/rules";
import { NOW, cartLine, delivery, item, trip } from "./helpers";

const priced = (price: number, fee = 0, weightGrams = 100, qty = 1) => ({ price, fee, weightGrams, qty });

describe("P1-P5 price breakdown", () => {
  test("P1 item total and fee are price x qty and fee x qty", () => {
    const t = breakdown([priced(100_000, 15_000, 200, 3), priced(50_000, 5_000, 100, 2)]);
    assert.equal(t.goods, 400_000);
    assert.equal(t.fee, 55_000);
  });

  // Whole-rupiah prices can never give an exact .5 at 20%; .4 and .6 are the neighbours.
  for (const [goods, duty] of [[1, 0], [2, 0], [3, 1], [7, 1], [8, 2], [12, 2], [13, 3]]) {
    test(`P2 duty on ${goods} rounds to ${duty}`, () => assert.equal(breakdown([priced(goods)]).duty, duty));
  }

  test("P2 the fee is not dutiable", () => {
    assert.equal(breakdown([priced(1000, 1_000_000)]).duty, 200);
  });

  test("P2 duty is rounded once on the item total, not per line", () => {
    assert.equal(breakdown([priced(2), priced(2)]).duty, 1); // 0.8, not 0 + 0
  });

  for (const [grams, cost] of [
    [1, 20_000], [999, 20_000], [1000, 20_000], [1001, 40_000],
    [1999, 40_000], [2000, 40_000], [2001, 60_000],
  ]) {
    test(`P3 delivery for ${grams} g is ${cost}`, () => {
      assert.equal(breakdown([priced(1, 0, grams)]).delivery, cost);
    });
  }

  test("P3 weight is summed across units before rounding up", () => {
    assert.equal(breakdown([priced(1, 0, 500, 2)]).delivery, 20_000);
    assert.equal(breakdown([priced(1, 0, 500, 2), priced(1, 0, 1)]).delivery, 40_000);
  });

  // 2% of the base lands just below, exactly on and just above .5.
  for (const [base, service] of [
    [1, 0], [24, 0], [25, 1], [26, 1], [74, 1], [75, 2], [76, 2], [124, 2], [125, 3], [126, 3],
    [1_234_524, 24_690], [1_234_525, 24_691], [1_234_526, 24_691],
  ]) {
    test(`P4 service fee on ${base} is ${service}, whether the base is price or fee`, () => {
      assert.equal(breakdown([priced(base)]).service, service);
      assert.equal(breakdown([priced(0, base)]).service, service);
      assert.equal(breakdown([priced(base - 1, 1)]).service, service);
    });
  }

  test("P4 every exact half rounds up, across many sizes of base", () => {
    for (let base = 25; base < 20_000_000; base += 50) {
      assert.equal(breakdown([priced(base)]).service, (base + 25) / 50, `base ${base}`);
    }
  });

  test("P4 the service fee is rounded once on the whole order, not per line or unit", () => {
    assert.equal(breakdown([priced(12), priced(13)]).service, 1); // 2% of 25, not 0 + 0
    assert.equal(breakdown([priced(20, 0, 100, 3)]).service, 1); // 2% of 60, not 3 x 0
  });

  test("P4 duty and delivery are not in the base", () => {
    // With duty the base would be 1500 (30), with delivery too 21500.
    assert.equal(breakdown([priced(1000, 250, 5000)]).service, 25);
  });

  test("P5 total = items + fee + duty + delivery + service fee", () => {
    const t = breakdown([priced(100_000, 15_000, 200)]);
    assert.equal(t.service, 2_300);
    assert.equal(t.total, 100_000 + 15_000 + 20_000 + 20_000 + 2_300);
    assert.equal(t.serviceRate, 0.02);
  });

  test("P5 an empty order is 0 everywhere", () => {
    const t = breakdown([]);
    for (const key of ["goods", "fee", "duty", "delivery", "service", "total", "weightGrams"] as const) {
      assert.equal(t[key], 0, key);
    }
  });

  // The add-item form accepts any positive number (step="any"), e.g. 1000.5.
  test("Money is whole rupiah: an order for a fractionally priced item has whole amounts", () => {
    const result = createOrder({
      trip: trip(),
      items: [item({ price: 1000.5, fee: 0.25 })],
      cart: [cartLine()],
      orders: [],
      now: NOW,
      delivery: delivery(),
      payment: "qris",
      id: "o1",
    });
    // Refusing the order would also satisfy the spec.
    if (!result.ok) return;
    for (const key of ["goods", "fee", "duty", "service", "total"] as const) {
      assert.ok(Number.isInteger(result.order.totals[key]), `${key} = ${result.order.totals[key]}`);
    }
  });
});

const x = (n: number) => "a".repeat(n);
const errorsFor = (over: Parameters<typeof delivery>[0]) => Object.keys(validateDelivery(delivery(over)));

describe("D1 name, city, address lengths", () => {
  for (const [field, min, max] of [["name", 2, 80], ["city", 2, 80], ["address", 10, 200]] as const) {
    for (const [length, ok] of [
      [0, false], [min - 1, false], [min, true], [min + 1, true], [max - 1, true], [max, true], [max + 1, false],
    ] as const) {
      test(`${field} of ${length} characters is ${ok ? "accepted" : "refused"}`, () => {
        assert.deepEqual(errorsFor({ [field]: x(length) }), ok ? [] : [field]);
      });
    }
    test(`${field}: surrounding spaces do not count towards the minimum`, () => {
      assert.deepEqual(errorsFor({ [field]: `   ${x(min - 1)}   ` }), [field]);
      assert.deepEqual(errorsFor({ [field]: " ".repeat(max) }), [field]);
    });
    test(`${field}: surrounding spaces do not count towards the maximum`, () => {
      assert.deepEqual(errorsFor({ [field]: `   ${x(max)}   ` }), []);
    });
  }
});

describe("D2 phone", () => {
  const digits = (n: number) => "1".repeat(n);
  for (const [n, ok] of [[0, false], [7, false], [8, true], [9, true], [14, true], [15, true], [16, false]] as const) {
    for (const prefix of ["", "+"]) {
      test(`"${prefix}" plus ${n} digits is ${ok ? "accepted" : "refused"}`, () => {
        assert.deepEqual(errorsFor({ phone: prefix + digits(n) }), ok ? [] : ["phone"]);
      });
    }
  }
  for (const phone of ["0812 3456 78", "0812-3456-78", "  +62-812 345 67  ", "+ 62 81234567"]) {
    test(`spaces and dashes are ignored: "${phone}"`, () => assert.deepEqual(errorsFor({ phone }), []));
  }
  test("spaces and dashes do not count as digits", () => {
    assert.deepEqual(errorsFor({ phone: "1-2-3-4-5-6-7" }), ["phone"]);
  });
  for (const phone of [
    "(021) 5551234", "0812.3456.78", "08123456a8", "++6281234567", "62+81234567", "081234567+",
    "０８１２３４５６７８", "0812–3456–78", "+",
  ]) {
    test(`nothing else is allowed: "${phone}"`, () => assert.deepEqual(errorsFor({ phone }), ["phone"]));
  }
});

describe("D3 postal code", () => {
  for (const [postalCode, ok] of [
    ["", false], ["1234", false], ["12345", true], ["123456", false], ["00000", true], [" 12345 ", true],
    ["12 345", false], ["12-345", false], ["1234a", false], ["+1234", false], ["12.45", false], ["１２３４５", false],
  ] as const) {
    test(`"${postalCode}" is ${ok ? "accepted" : "refused"}`, () => {
      assert.deepEqual(errorsFor({ postalCode }), ok ? [] : ["postalCode"]);
    });
  }
});

test("all five fields are required", () => {
  assert.deepEqual(
    errorsFor({ name: "", phone: "", address: "", city: "", postalCode: "" }).sort(),
    ["address", "city", "name", "phone", "postalCode"],
  );
});
