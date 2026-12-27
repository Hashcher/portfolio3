// Cross-feature cohesion: a customer who opens a share link must be able to check out.
import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import type { Item, Trip } from "../app/jastip/_lib/types";
import { NOW, cartLine, fakeBrowser, item, stubReact, trip } from "./helpers";

const { storage, window } = fakeBrowser();
stubReact();
const share = await import("../app/jastip/_lib/share");
const { LIMITS, cityError, validateItemInput } = await import("../app/jastip/_lib/limits");
const { checkoutProblems } = await import("../app/jastip/_lib/rules");

function open(t: Trip, items: Item[]) {
  window.location.hash = "#" + share.sharePath(t, items).split("#")[1];
  return share.useLinkedTrip().shared;
}

beforeEach(() => storage.clear());

test("everything checkout needs survives the link", () => {
  const shared = open(trip({ kgLimit: 1.5 }), [item()]);
  assert.ok(shared);
  assert.deepEqual(shared.trip, trip({ kgLimit: 1.5 }));
  assert.deepEqual(shared.items, [item()]);
  assert.deepEqual(
    checkoutProblems({ trip: shared.trip, items: shared.items, cart: [cartLine()], orders: [], now: NOW }),
    [],
  );
});

test("hidden items and other trips' items are not shared", () => {
  const shared = open(trip(), [item(), item({ id: "h", hidden: true }), item({ id: "o", tripId: "t2" })]);
  assert.deepEqual(shared?.items.map((i) => i.id), ["shirt"]);
});

test("non-Latin names survive", () => {
  assert.equal(open(trip(), [item({ name: "抹茶 チョコ 🍫" })])?.items[0].name, "抹茶 チョコ 🍫");
});

test("a remembered link is listed again", () => {
  share.rememberSharedTrip({ trip: trip(), items: [item()] });
  assert.equal(share.useSavedTrips()?.[0].trip.id, "t1");
});

for (const raw of ["x", "[]", "null", '{"t1":5}', '{"t1":"%%%"}']) {
  test(`corrupted saved trips ${JSON.stringify(raw)} read as none`, () => {
    storage.setItem("jastip:shared:v2", raw);
    assert.deepEqual(share.useSavedTrips(), []);
  });
}

for (const hash of ["#d=", "#d=%%%", "#d=bm90IGpzb24", "#d=" + "A".repeat(100_001)]) {
  test(`damaged link ${hash.slice(0, 20)} is rejected without crashing`, () => {
    window.location.hash = hash;
    assert.equal(share.useLinkedTrip().shared, null);
  });
}

// L1: "Anything within these limits gives a share link that opens."
describe("L1 data exactly at every limit at once makes a link that opens", () => {
  // Accented, quoted and CJK characters take more room in a link than plain letters.
  for (const [label, char] of [["Latin letters", "a"], ["accented letters", "é"], ["quote marks", '"'], ["Japanese characters", "茶"]] as const) {
    test(`200 items, all text at its limit, in ${label}`, () => {
      const city = char.repeat(LIMITS.city);
      const name = char.repeat(LIMITS.itemName);
      // 20 different sizes, each exactly 20 characters.
      const sizes = Array.from({ length: LIMITS.sizes }, (_, i) => String(i).padStart(2, "0") + char.repeat(LIMITS.sizeLabel - 2));
      const input = { name, price: "1000000", fee: "100000", weight: "1000", sizes: sizes.join(","), maxQty: "99" };
      assert.deepEqual(validateItemInput(input), {}, "the form accepts this item");
      assert.equal(cityError(city), undefined);
      const items = Array.from({ length: LIMITS.itemsPerTrip }, (_, i) =>
        item({ id: `item${String(i).padStart(4, "0")}`, name, sizes, price: 1_000_000, fee: 100_000, weightGrams: 1000, maxQty: 99 }),
      );
      const shared = open(trip({ fromCity: city, fromCountry: city, toCity: city }), items);
      assert.ok(shared, "the link did not open");
      assert.equal(shared.items.length, 200);
      assert.deepEqual(shared.items[199].sizes, sizes);
    });
  }
});
