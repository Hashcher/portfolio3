"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import Countdown from "../../../../_components/Countdown";
import { addToCart, useCart, type CartLine } from "../../../../_lib/cart";
import { msLeft, useNow } from "../../../../_lib/countdown";
import { rupiah } from "../../../../_lib/format";
import { useOrders } from "../../../../_lib/orders";
import type { Order } from "../../../../_lib/orderTypes";
import { remainingAllowance } from "../../../../_lib/rules";
import type { Item, Trip } from "../../../../_lib/types";
import { useTrip } from "../../../../_lib/useTrip";

const muted = { color: "var(--muted)" };

export default function CustomerItemPage() {
  const { id, itemId } = useParams<{ id: string; itemId: string }>();
  const view = useTrip(id);
  const lines = useCart();
  const orders = useOrders()?.orders;

  if (view.status === "loading" || !lines || !orders) return <p style={muted}>Loading item…</p>;

  if (view.status === "missing") {
    return (
      <div className="card p-8 text-center">
        <h1 className="text-lg font-medium">
          {view.linkBroken ? "This link is incomplete or damaged" : "Trip not found"}
        </h1>
        <p className="mt-2 text-sm" style={muted}>
          Ask the traveller to send you the full trip link again.
        </p>
        <Link href="/jastip/shop" className="btn mt-4">
          Browse trips
        </Link>
      </div>
    );
  }

  const item = view.items.find((i) => i.id === itemId);
  const back = `/jastip/t/${id}${view.hash}`;

  return (
    <div className="flex flex-col gap-4">
      <Link href={back} className="self-start text-sm hover:underline">
        ← Back to trip
      </Link>

      {view.stale && (
        <p className="error">This link is damaged, so you are seeing an earlier saved copy of the trip.</p>
      )}

      {item ? (
        <ItemDetail key={item.id} trip={view.trip} item={item} lines={lines} orders={orders} />
      ) : (
        <div className="card p-8 text-center">
          <h1 className="text-lg font-medium">Item not found</h1>
          <p className="mt-2 text-sm" style={muted}>
            It may have been removed or hidden by the traveller.
          </p>
          <Link href={back} className="btn mt-4">
            See other items
          </Link>
        </div>
      )}
    </div>
  );
}

function ItemDetail({ trip, item, lines, orders }: { trip: Trip; item: Item; lines: CartLine[]; orders: Order[] }) {
  const now = useNow();
  const [choice, setChoice] = useState<number | null>(null);
  const [qty, setQty] = useState(1);
  const [error, setError] = useState("");
  const [added, setAdded] = useState("");

  const hasSizes = item.sizes.length > 0;
  // A single size needs no choosing.
  const selected = item.sizes.length === 1 ? 0 : choice;
  const size = selected === null ? undefined : item.sizes[selected];
  const needsSize = hasSizes && size === undefined;

  const chosen = lines.filter((l) => l.tripId === trip.id && l.itemId === item.id);
  const remaining = remainingAllowance(item, lines, orders);
  const count = Math.max(1, Math.min(qty, remaining));
  const closed = now !== null && msLeft(trip.orderDeadline, now) === 0;
  const blocked = now === null || closed || remaining === 0;

  function change(next: number) {
    setQty(next);
    setAdded("");
  }

  function add() {
    setAdded("");
    if (msLeft(trip.orderDeadline, Date.now()) === 0) {
      setError("Orders for this trip have closed.");
      return;
    }
    if (needsSize || remaining === 0) return;
    try {
      addToCart({ tripId: trip.id, itemId: item.id, size: size ?? "", qty: count });
    } catch {
      setError("Could not save your choice. Your browser's storage may be full or blocked.");
      return;
    }
    setError("");
    setQty(1);
    setAdded(`Added ${count} × ${item.name}${size ? ` (${size})` : ""} to your order.`);
  }

  return (
    <article className="card grid gap-4 p-4 sm:grid-cols-2">
      {item.photo.startsWith("data:image/") ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URL from localStorage
        <img src={item.photo} alt={item.name} className="aspect-square w-full object-cover" />
      ) : (
        <div
          className="flex aspect-square w-full items-center justify-center text-sm"
          style={{ background: "var(--line)", ...muted }}
        >
          No photo
        </div>
      )}

      <div className="flex min-w-0 flex-col gap-3 text-sm">
        <h1 className="break-words text-xl font-medium">{item.name}</h1>
        <div>
          <p className="price text-2xl">{rupiah(item.price)}</p>
          <p>+ {rupiah(item.fee)} jastip fee</p>
          <p style={muted}>
            {item.weightGrams.toLocaleString("id-ID")} g · max {item.maxQty}
          </p>
        </div>
        <Countdown deadline={trip.orderDeadline} />

        {hasSizes && (
          <fieldset disabled={blocked}>
            <legend className="mb-1" style={muted}>
              Size
            </legend>
            <div className="flex flex-wrap gap-2">
              {item.sizes.map((label, i) => (
                <label key={i} className="cursor-pointer has-disabled:cursor-not-allowed has-disabled:opacity-50">
                  <input
                    type="radio"
                    name="size"
                    className="peer sr-only"
                    checked={selected === i}
                    onChange={() => {
                      setChoice(i);
                      setAdded("");
                    }}
                  />
                  <span className="block rounded-sm border border-(--line) px-3 py-1.5 break-all peer-checked:border-(--brand) peer-checked:bg-(--brand-light) peer-checked:text-(--brand) peer-focus-visible:outline-2 peer-focus-visible:outline-(--brand)">
                    {label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {!blocked && (
          <>
            <div className="flex items-center gap-2" role="group" aria-label="Quantity">
              <span style={muted}>Quantity</span>
              <button
                type="button"
                className="btn-outline"
                aria-label="Decrease quantity"
                disabled={count <= 1}
                onClick={() => change(count - 1)}
              >
                −
              </button>
              <output className="min-w-8 text-center tabular-nums">{count}</output>
              <button
                type="button"
                className="btn-outline"
                aria-label="Increase quantity"
                disabled={count >= remaining}
                onClick={() => change(count + 1)}
              >
                +
              </button>
              <span style={muted}>{remaining} left for you</span>
            </div>
            <p>
              Subtotal <span className="price text-lg">{rupiah((item.price + item.fee) * count)}</span>
            </p>
          </>
        )}

        {closed ? (
          <p style={muted}>Orders for this trip have closed.</p>
        ) : remaining === 0 ? (
          <p style={muted}>You have already chosen or ordered the maximum of {item.maxQty} for this item.</p>
        ) : (
          needsSize && <p style={muted}>Choose a size to continue.</p>
        )}

        <button type="button" className="btn" disabled={blocked || needsSize} onClick={add}>
          Add to order
        </button>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <p role="status">{added}</p>
        {chosen.length > 0 && (
          <Link href="/jastip/cart" className="btn-outline">
            Go to cart
          </Link>
        )}

        {chosen.length > 0 && (
          <section>
            <h2 className="font-medium">Already chosen</h2>
            <ul>
              {chosen.map((line) => (
                <li key={line.size} className="break-words">
                  {line.size || (hasSizes ? "No size" : "Quantity")}: {line.qty}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}
