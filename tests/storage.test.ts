// SPEC F5 and B3 through localStorage: orders.ts, cart.ts, store.ts.
import assert from "node:assert/strict";
import { beforeEach, describe, mock, test } from "node:test";
import { at, cartLine, delivery, fakeBrowser, item, order, stubReact, trip } from "./helpers";

const { storage } = fakeBrowser();
stubReact();
const orders = await import("../app/jastip/_lib/orders");
const cart = await import("../app/jastip/_lib/cart");
const store = await import("../app/jastip/_lib/store");

const CART = "jastip:cart:v1";
const ORDERS = "jastip:orders:v1";
const pay = () => orders.placeOrder({ trip: trip(), items: [item()], delivery: delivery(), payment: "qris" });
const setOrders = (list: unknown[]) => storage.setItem(ORDERS, JSON.stringify({ orders: list, receipts: {} }));
const target = { tripId: "t1", itemId: "shirt", size: "M" };

beforeEach(() => {
  storage.clear();
  mock.timers.reset();
  mock.timers.enable({ apis: ["Date"], now: at(2027, 1, 10, 12) });
});

describe("cart", () => {
  test("adding the same item and size accumulates; another size is a new line", () => {
    cart.addToCart(cartLine({ qty: 1 }));
    cart.addToCart(cartLine({ qty: 2 }));
    cart.addToCart(cartLine({ size: "S" }));
    assert.deepEqual(cart.readCart().map((l) => [l.size, l.qty]), [["M", 3], ["S", 1]]);
  });
  for (const qty of [0, -1]) {
    test(`C2 quantity ${qty} removes the line`, () => {
      cart.addToCart(cartLine({ qty: 2 }));
      cart.addToCart(cartLine({ size: "S" }));
      cart.setCartQty(cartLine(), qty);
      assert.deepEqual(cart.readCart().map((l) => l.size), ["S"]);
    });
  }
  test("C2 quantity 1 keeps the line", () => {
    cart.addToCart(cartLine({ qty: 3 }));
    cart.setCartQty(cartLine(), 1);
    assert.equal(cart.readCart()[0].qty, 1);
  });
  for (const raw of ["", "not json", "{}", "null", '"x"', "[null]", '[{"qty":1}]',
    '[{"tripId":"t1","itemId":"a","size":"","qty":1.5}]', '[{"tripId":"t1","itemId":"a","size":"","qty":-2}]',
    '[{"tripId":"t1","itemId":"a","size":"","qty":"2"}]']) {
    test(`corrupted cart ${JSON.stringify(raw)} reads as empty`, () => {
      storage.setItem(CART, raw);
      assert.deepEqual(cart.readCart(), []);
    });
  }
  test("a refused write throws and changes nothing", () => {
    cart.addToCart(cartLine());
    storage.refuse.add(CART);
    assert.throws(() => cart.addToCart(cartLine()));
    assert.equal(cart.readCart()[0].qty, 1);
  });
});

describe("F3/F5 placeOrder", () => {
  test("creates one paid order and removes only that trip's lines", () => {
    cart.addToCart(cartLine());
    cart.addToCart(cartLine({ tripId: "t2" }));
    const result = pay();
    assert.ok(result.ok);
    assert.equal(orders.readOrders().orders.length, 1);
    assert.deepEqual(cart.readCart().map((l) => l.tripId), ["t2"]);
  });
  test("paying twice does not create two orders", () => {
    cart.addToCart(cartLine());
    assert.equal(pay().ok, true);
    assert.equal(pay().ok, false);
    assert.equal(orders.readOrders().orders.length, 1);
  });
  test("the deadline is checked at the moment of payment", () => {
    cart.addToCart(cartLine());
    mock.timers.setTime(at(2027, 1, 21));
    assert.equal(pay().ok, false);
    assert.equal(orders.readOrders().orders.length, 0);
    assert.equal(cart.readCart().length, 1);
  });
  test("a refused order write keeps the cart and creates nothing", () => {
    cart.addToCart(cartLine());
    storage.refuse.add(ORDERS);
    assert.throws(pay);
    assert.equal(cart.readCart().length, 1);
    assert.equal(orders.readOrders().orders.length, 0);
  });
  test("F5 retrying after the cart could not be cleared does not create a second order", () => {
    cart.addToCart(cartLine());
    storage.refuse.add(CART);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        pay();
      } catch {
        // the screen reports a storage failure and offers to pay again
      }
    }
    assert.ok(orders.readOrders().orders.length <= 1, `${orders.readOrders().orders.length} orders`);
  });
});

describe("F5 placeOrder when one of the two writes fails", () => {
  const fill = () => {
    cart.addToCart(cartLine({ size: "S" }));
    cart.addToCart(cartLine({ tripId: "t2" }));
    cart.addToCart(cartLine({ qty: 2 }));
    return cart.readCart();
  };
  for (const [label, key] of [["clearing the cart", CART], ["saving the order", ORDERS]] as const) {
    test(`${label} fails: no order, the cart is exactly as before, and paying again makes one order`, () => {
      const before = fill();
      storage.refuse.add(key);
      assert.throws(pay);
      assert.equal(orders.readOrders().orders.length, 0);
      assert.deepEqual(cart.readCart(), before);
      storage.refuse.clear();
      assert.equal(pay().ok, true);
      assert.equal(pay().ok, false);
      assert.equal(orders.readOrders().orders.length, 1);
      assert.deepEqual(cart.readCart().map((l) => l.tripId), ["t2"]);
    });
  }
  test("saving the order fails: earlier orders are untouched", () => {
    setOrders([order()]);
    fill();
    storage.refuse.add(ORDERS);
    assert.throws(pay);
    assert.deepEqual(orders.readOrders().orders, [order()]);
  });
});

describe("B3 receipts and order updates", () => {
  test("buying stores the receipt and links it to the line", () => {
    setOrders([order()]);
    orders.recordPurchase(target, "bought", "data:image/png;base64,AA");
    const data = orders.readOrders();
    assert.equal(data.receipts[data.orders[0].lines[0].receiptId!], "data:image/png;base64,AA");
  });
  test("buying without a receipt changes nothing", () => {
    setOrders([order()]);
    assert.throws(() => orders.recordPurchase(target, "bought"));
    assert.equal(orders.readOrders().orders[0].lines[0].state, "pending");
  });
  test("a receipt too big to store leaves the row pending", () => {
    setOrders([order()]);
    storage.refuse.add(ORDERS);
    assert.throws(() => orders.recordPurchase(target, "bought", "data:image/png;base64,AA"));
    assert.equal(orders.readOrders().orders[0].lines[0].state, "pending");
  });
  test("unknown order id is an error", () => {
    assert.throws(() => orders.advanceOrder("nope"));
    assert.throws(() => orders.receiveOrder("nope"));
  });
  test("T4 confirming twice through storage fails the second time", () => {
    setOrders([order({ status: "shipped" })]);
    orders.receiveOrder("o1");
    assert.throws(() => orders.receiveOrder("o1"));
    assert.equal(orders.readOrders().orders[0].status, "received");
  });
});

describe("corrupted stored data does not crash reads", () => {
  for (const raw of ["", "not json", "null", "[]", "7", '{"orders":{}}', '{"orders":"x","receipts":null}']) {
    test(`orders ${JSON.stringify(raw)}`, () => {
      storage.setItem(ORDERS, raw);
      assert.deepEqual(orders.readOrders(), { orders: [], receipts: {} });
    });
  }
  test("damaged delivery details fall back to empty fields", () => {
    storage.setItem("jastip:delivery:v1", "{oops");
    assert.equal(orders.useDelivery()?.name, "");
  });
  test("saved delivery details are read back", () => {
    orders.saveDelivery(delivery());
    assert.deepEqual(orders.useDelivery(), delivery());
  });
});

test("store: a refused write leaves the trip unsaved", () => {
  storage.refuse.add("jastip:v2");
  assert.throws(() => store.saveTrip(trip()));
  assert.deepEqual(store.useData()?.trips, []);
});
