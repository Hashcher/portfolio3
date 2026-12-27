"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import PriceBreakdown from "../../../_components/PriceBreakdown";
import { useNow } from "../../../_lib/countdown";
import { placeOrder, useDelivery, useOrders } from "../../../_lib/orders";
import type { PaymentMethod } from "../../../_lib/orderTypes";
import { breakdown, checkoutProblems, PAYMENT_METHODS, pricedLines, validateDelivery } from "../../../_lib/rules";
import { useCartGroups } from "../../../_lib/useCartGroups";

const muted = { color: "var(--muted)" };

export default function PaymentPage() {
  const { tripId } = useParams<{ tripId: string }>();
  const router = useRouter();
  const groups = useCartGroups();
  const data = useOrders();
  const delivery = useDelivery();
  const now = useNow();
  const [method, setMethod] = useState<PaymentMethod>("bank");
  const [errors, setErrors] = useState<string[]>([]);
  const [placed, setPlaced] = useState(false);
  // A ref, so that a second click before the next render is ignored too.
  const paid = useRef(false);

  // Comes first: paying empties the cart before the next page has loaded.
  if (placed) return <p role="status">Payment successful. Opening your order…</p>;

  if (!groups || !data || !delivery || now === null) return <p style={muted}>Loading payment…</p>;

  const checkout = `/jastip/checkout/${encodeURIComponent(tripId)}`;
  const group = groups.find((g) => g.tripId === tripId);
  const trip = group?.trip;
  const problems =
    group && trip
      ? checkoutProblems({ trip, items: group.items, cart: group.lines, orders: data.orders, now })
      : [group ? "This trip is no longer available." : "You have nothing to pay for on this trip."];
  const incomplete = Object.keys(validateDelivery(delivery)).length > 0;

  if (!group || !trip || problems.length > 0 || incomplete) {
    const toCart = problems.length > 0;
    return (
      <div className="card p-8 text-center">
        <h1 className="text-lg font-medium">You cannot pay yet</h1>
        <ul className="error mt-2" role="alert">
          {(toCart ? problems : ["Enter your delivery details first."]).map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <Link href={toCart ? "/jastip/cart" : checkout} className="btn mt-4">
          {toCart ? "Back to cart" : "Enter delivery details"}
        </Link>
      </div>
    );
  }

  const { items } = group;

  function succeed() {
    if (paid.current || !trip || !delivery) return;
    paid.current = true;
    try {
      const result = placeOrder({ trip, items, delivery, payment: method });
      if (result.ok) {
        setPlaced(true);
        router.replace(`/jastip/orders/${result.order.id}?placed=1`);
        return;
      }
      setErrors(result.errors);
    } catch {
      setErrors(["Could not save your order. Your browser's storage may be full or blocked."]);
    }
    paid.current = false;
  }

  return (
    <div className="flex flex-col gap-4">
      <Link href={checkout} className="self-start text-sm hover:underline">
        ← Back to delivery details
      </Link>
      <h1 className="text-xl font-medium">Payment</h1>
      <p className="card p-4 text-sm">
        <strong>This is a demo.</strong> No money moves, and you are never asked for card, account or PIN details.
      </p>

      <section className="card p-4">
        <PriceBreakdown totals={breakdown(pricedLines({ trip, items, cart: group.lines }))} />
        <p className="mt-3 break-words text-sm" style={muted}>
          Deliver to {delivery.name.trim()}, {delivery.phone.trim()}, {delivery.address.trim()},{" "}
          {delivery.city.trim()} {delivery.postalCode.trim()}
        </p>
      </section>

      <section className="card flex flex-col gap-3 p-4">
        <fieldset className="flex flex-col gap-2 text-sm">
          <legend className="mb-2 font-medium">Payment method</legend>
          {(Object.keys(PAYMENT_METHODS) as PaymentMethod[]).map((key) => (
            <label key={key} className="flex cursor-pointer items-center gap-2">
              <input type="radio" name="method" checked={method === key} onChange={() => setMethod(key)} />
              {PAYMENT_METHODS[key]}
            </label>
          ))}
        </fieldset>
        {errors.length > 0 && (
          <ul className="error" role="alert">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="btn-outline"
            onClick={() => setErrors(["Payment failed. No order was created and your cart is unchanged."])}
          >
            Simulate failed payment
          </button>
          <button type="button" className="btn" onClick={succeed}>
            Simulate successful payment
          </button>
        </div>
      </section>
    </div>
  );
}
