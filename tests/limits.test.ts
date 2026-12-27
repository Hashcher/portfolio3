// SPEC L1 input limits and the whole-rupiah rule, against limits.ts.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { LIMITS, canAddItem, cityError, parseSizes, validateItemInput, type ItemInput } from "../app/jastip/_lib/limits";
import { pricedLines } from "../app/jastip/_lib/rules";
import { cartLine, item, trip } from "./helpers";

const input = (over: Partial<ItemInput> = {}): ItemInput => ({
  name: "Shirt", price: "1000", fee: "0", weight: "100", sizes: "", maxQty: "1", ...over,
});
const errors = (over: Partial<ItemInput>) => Object.keys(validateItemInput(input(over)));
const sizeList = (n: number) => Array.from({ length: n }, (_, i) => `s${i}`).join(",");

describe("L1 item name up to 100 characters", () => {
  for (const [n, ok] of [[0, false], [1, true], [99, true], [100, true], [101, false]] as const) {
    test(`${n}: ${ok ? "accepted" : "refused"}`, () => assert.deepEqual(errors({ name: "a".repeat(n) }), ok ? [] : ["name"]));
  }
  test("surrounding spaces are not counted", () => assert.deepEqual(errors({ name: `  ${"a".repeat(100)}  ` }), []));
});

describe("L1 city and country up to 80 characters", () => {
  for (const [n, ok] of [[79, true], [80, true], [81, false]] as const) {
    test(`${n}: ${ok ? "accepted" : "refused"}`, () => assert.equal(cityError("a".repeat(n)) === undefined, ok));
  }
  test("surrounding spaces are not counted", () => assert.equal(cityError(`  ${"a".repeat(80)}  `), undefined));
});

describe("L1 up to 20 sizes of up to 20 characters", () => {
  for (const [n, ok] of [[0, true], [19, true], [20, true], [21, false]] as const) {
    test(`${n} sizes: ${ok ? "accepted" : "refused"}`, () => assert.deepEqual(errors({ sizes: sizeList(n) }), ok ? [] : ["sizes"]));
  }
  for (const [n, ok] of [[19, true], [20, true], [21, false]] as const) {
    test(`a size of ${n} characters: ${ok ? "accepted" : "refused"}`, () => {
      assert.deepEqual(errors({ sizes: `S, ${"x".repeat(n)}` }), ok ? [] : ["sizes"]);
    });
  }
  test("repeats and blanks are not counted", () => {
    assert.deepEqual(errors({ sizes: `${sizeList(20)},s0, ,` }), []);
    assert.equal(parseSizes(" S ,M,S,, ").join("|"), "S|M");
  });
});

describe("L1 up to 200 items per trip", () => {
  assert.equal(LIMITS.itemsPerTrip, 200);
  for (const [existing, ok] of [[0, true], [199, true], [200, false], [201, false]] as const) {
    test(`with ${existing} items, adding is ${ok ? "allowed" : "refused"}`, () => assert.equal(canAddItem(existing), ok));
  }
});

describe("money is whole rupiah: the form refuses fractions", () => {
  for (const [price, ok] of [["", false], ["-1", false], ["0", false], ["0.5", false], ["1", true], ["1.5", false], ["1000.01", false], ["abc", false]] as const) {
    test(`price "${price}"`, () => assert.deepEqual(errors({ price }), ok ? [] : ["price"]));
  }
  for (const [fee, ok] of [["", false], [" ", false], ["-1", false], ["0", true], ["0.5", false], ["1", true]] as const) {
    test(`fee "${fee}"`, () => assert.deepEqual(errors({ fee }), ok ? [] : ["fee"]));
  }
  for (const [price, rounded] of [[1000.4, 1000], [1000.5, 1001], [1000.6, 1001]] as const) {
    test(`an older price of ${price} is rounded to ${rounded} when ordered`, () => {
      const [line] = pricedLines({ trip: trip(), items: [item({ price, fee: price })], cart: [cartLine()] });
      assert.deepEqual([line.price, line.fee], [rounded, rounded]);
    });
  }
});
