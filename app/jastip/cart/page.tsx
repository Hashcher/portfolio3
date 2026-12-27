"use client";

import Link from "next/link";
import { useState } from "react";
import PriceBreakdown from "../_components/PriceBreakdown";
import { setCartQty, type CartLine } from "../_lib/cart";
import { useNow } from "../_lib/countdown";
import { comingFrom, rupiah } from "../_lib/format";
import { useOrders } from "../_lib/orders";
import type { Order } from "../_lib/orderTypes";
import { breakdown, checkoutProblems, pricedLines, remainingAllowance } from "../_lib/rules";
import { useCartGroups, type CartGroup } from "../_lib/useCartGroups";

const muted = { color: "var(--muted)" };

export default function CartPage() {
  const groups = useCartGroups();
  const data = useOrders();
  const now = useNow();
  const [error, setError] = useState("");

  if (!groups || !data || now === null) return <p style={muted}>Loading cart…</p>;

  if (groups.length === 0) {
    return (
      <div className="card p-8 text-center">
        <h1 className="text-lg font-medium">Your cart is empty</h1>
        <Link href="/jastip/shop" className="btn mt-4">
          Browse trips
        </Link>
      </div>
    );
  }

  function change(line: CartLine, qty: number) {
    try {
      setCartQty(line, qty);
      setError("");
    } catch {
      setError("Could not update your cart. Your browser's storage may be full or blocked.");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-medium">Your cart</h1>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {groups.map((group) => (
        <TripGroup key={group.tripId} group={group} orders={data.orders} now={now} onChange={change} />
      ))}
    </div>
  );
}

function TripGroup({
  group,
  orders,
  now,
  onChange,
}: {
  group: CartGroup;
  orders: Order[];
  now: number;
  onChange: (line: CartLine, qty: number) => void;
}) {
  const { tripId, trip, items, lines } = group;
  const problems = trip
    ? checkoutProblems({ trip, items, cart: lines, orders, now })
    : ["This trip is no longer available. Remove its items."];

  return (
    <section className="card flex flex-col gap-3 p-4">
      <h2 className="break-words text-lg font-medium">
        {trip ? `${comingFrom(trip)} → ${trip.toCity}` : "Unknown trip"}
      </h2>

      <ul className="flex flex-col gap-3">
        {lines.map((line) => {
          const item = items.find((i) => i.id === line.itemId);
          const name = item?.name ?? "Unavailable item";
          const label = line.size ? `${name} (${line.size})` : name;
          const more = item ? remainingAllowance(item, lines, orders) : 0;
          return (
            <li
              key={JSON.stringify([line.itemId, line.size])}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-(--line) pb-3 text-sm"
            >
              <div className="min-w-0">
                <p className="break-words">{label}</p>
                {item && (
                  <p style={muted}>
                    <span className="price">{rupiah(item.price)}</span> + {rupiah(item.fee)} jastip fee
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2" role="group" aria-label={`Quantity of ${label}`}>
                <button
                  type="button"
                  className="btn-outline"
                  aria-label={`Decrease quantity of ${label}`}
                  onClick={() => onChange(line, line.qty - 1)}
                >
                  −
                </button>
                <output className="min-w-8 text-center tabular-nums">{line.qty}</output>
                <button
                  type="button"
                  className="btn-outline disabled:opacity-50"
                  aria-label={`Increase quantity of ${label}`}
                  disabled={more === 0}
                  onClick={() => onChange(line, line.qty + 1)}
                >
                  +
                </button>
                <button type="button" className="cursor-pointer underline" onClick={() => onChange(line, 0)}>
                  Remove<span className="sr-only"> {label}</span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {trip && <PriceBreakdown totals={breakdown(pricedLines({ trip, items, cart: lines }))} />}

      {problems.length > 0 && (
        <ul className="error" role="alert">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      {problems.length === 0 ? (
        <Link href={`/jastip/checkout/${encodeURIComponent(tripId)}`} className="btn self-end">
          Checkout
        </Link>
      ) : (
        <button type="button" className="btn self-end" disabled>
          Checkout
        </button>
      )}
    </section>
  );
}
