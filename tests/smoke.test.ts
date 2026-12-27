import assert from "node:assert/strict";
import test from "node:test";
import { breakdown } from "../app/jastip/_lib/rules";

test("breakdown adds up", () => {
  assert.equal(breakdown([{ price: 100, fee: 10, weightGrams: 1, qty: 1 }]).total, 20132); // 100 + 10 + 20 duty + 20000 delivery + 2 service
});
