"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import StatusControls from "../../../_components/StatusControls";
import { comingFrom, rupiah } from "../../../_lib/format";
import type { LineState, Order } from "../../../_lib/orderTypes";
import { recordPurchase, useOrders } from "../../../_lib/orders";
import { refundAmount, shoppingList, type ShoppingEntry } from "../../../_lib/rules";
import { useData } from "../../../_lib/store";
import { compressPhoto } from "../photo";

const STATE_LABELS: Record<LineState, string> = { pending: "To buy", bought: "Bought", soldOut: "Sold out" };

const lineLabel = ({ qty, name, size }: { qty: number; name: string; size: string }) =>
  `${qty} × ${name}${size ? `, size ${size}` : ""}`;

export default function TripOrdersPage() {
  const { id } = useParams<{ id: string }>();
  // Keyed so photo and error state never carry over between trips.
  return <TripOrders key={id} id={id} />;
}

function TripOrders({ id }: { id: string }) {
  const data = useData();
  const orderData = useOrders();

  if (!data || !orderData) return <p className="py-10 text-center text-sm text-gray-500">Loading…</p>;

  const trip = data.trips.find((t) => t.id === id);
  if (!trip) {
    return (
      <div className="card space-y-3 p-8 text-center">
        <h1 className="text-lg font-semibold">Trip not found</h1>
        <p className="text-sm text-gray-500">This trip does not exist in this browser.</p>
        <Link href="/jastip/trips" className="btn">
          Back to my trips
        </Link>
      </div>
    );
  }

  const orders = orderData.orders.filter((o) => o.tripId === trip.id);
  const rows = shoppingList(orders, trip.id);

  return (
    <div className="space-y-4">
      <Link href={`/jastip/trips/${trip.id}`} className="text-sm text-gray-500 hover:underline">
        ← Back to trip
      </Link>
      <h1 className="break-words text-xl font-semibold">
        Orders: {comingFrom(trip)} → {trip.toCity}
      </h1>

      {orders.length === 0 ? (
        <p className="card p-8 text-center text-sm text-gray-500">No orders for this trip yet.</p>
      ) : (
        <>
          <h2 className="text-base font-semibold">Shopping list</h2>
          <ul className="space-y-2">
            {rows.map((row) => (
              <ShoppingRow
                key={JSON.stringify([row.itemId, row.size, row.state])}
                tripId={trip.id}
                row={row}
                receipts={orderData.receipts}
              />
            ))}
          </ul>

          <h2 className="text-base font-semibold">Incoming orders ({orders.length})</h2>
          <ul className="space-y-2">
            {[...orders].reverse().map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function ShoppingRow({
  tripId,
  row,
  receipts,
}: {
  tripId: string;
  row: ShoppingEntry;
  receipts: Record<string, string>;
}) {
  const [photo, setPhoto] = useState("");
  const [processing, setProcessing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const label = lineLabel(row);

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    input.value = ""; // allow picking the same file again
    if (!file) return;
    setError("");
    setProcessing(true);
    try {
      setPhoto(await compressPhoto(file));
    } catch {
      setError("Could not read that image. Try a JPG or PNG file.");
    } finally {
      setProcessing(false);
    }
  }

  function record(outcome: "bought" | "soldOut") {
    setError("");
    try {
      const target = { tripId, itemId: row.itemId, size: row.size };
      recordPurchase(target, outcome, outcome === "bought" ? photo : undefined);
    } catch (e) {
      // A DOMException here means the browser refused the write.
      setError(
        e instanceof Error && !(e instanceof DOMException)
          ? e.message
          : "Could not save: your browser's storage is full. Nothing was changed.",
      );
    }
  }

  return (
    <li className="card space-y-2 p-3">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 break-words text-sm font-medium">{label}</p>
        <span className="badge shrink-0">{STATE_LABELS[row.state]}</span>
      </div>

      {row.receiptIds.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {row.receiptIds.map(
            (receiptId) =>
              receipts[receiptId] && (
                // eslint-disable-next-line @next/next/no-img-element -- local data URL
                <img
                  key={receiptId}
                  src={receipts[receiptId]}
                  alt={`Receipt for ${label}`}
                  className="h-16 w-16 rounded border border-gray-200 object-cover"
                />
              ),
          )}
        </div>
      )}

      {row.state === "pending" && (
        <>
          <div className="flex items-center gap-3">
            {photo && (
              // eslint-disable-next-line @next/next/no-img-element -- local data URL
              <img src={photo} alt="Selected receipt" className="h-16 w-16 rounded object-cover" />
            )}
            <label className="field min-w-0">
              {processing ? "Processing…" : "Receipt photo (needed to mark as bought)"}
              <input
                type="file"
                accept="image/*"
                onChange={pickPhoto}
                disabled={processing}
                className="w-full text-xs"
              />
            </label>
          </div>
          {confirming ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <p className="text-sm">Mark {label} as sold out and refund it? This cannot be undone.</p>
              <button type="button" className="btn-outline" onClick={() => setConfirming(false)}>
                Cancel
              </button>
              <button type="button" className="btn" onClick={() => record("soldOut")}>
                Yes, sold out
              </button>
            </div>
          ) : (
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-outline" onClick={() => setConfirming(true)}>
                Mark sold out
              </button>
              <button
                type="button"
                className="btn"
                disabled={!photo || processing}
                onClick={() => record("bought")}
              >
                Mark as bought
              </button>
            </div>
          )}
        </>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}

function OrderCard({ order }: { order: Order }) {
  const { delivery } = order;
  const refund = refundAmount(order);
  return (
    <li className="card space-y-2 p-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="break-words font-semibold">{delivery.name}</h3>
        <span className="text-xs text-gray-500">{order.id}</span>
      </div>
      <p className="break-words text-xs text-gray-500">
        {delivery.phone} · {delivery.address}, {delivery.city} {delivery.postalCode}
      </p>
      <ul className="space-y-1">
        {order.lines.map((line) => (
          <li key={JSON.stringify([line.itemId, line.size])} className="flex justify-between gap-3">
            <span className="min-w-0 break-words">{lineLabel(line)}</span>
            <span className="shrink-0 text-gray-500">{STATE_LABELS[line.state]}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between gap-3 border-t border-(--line) pt-2 font-medium">
        <span>Total</span>
        <span className="price">{rupiah(order.totals.total)}</span>
      </p>
      {refund > 0 && (
        <p className="flex justify-between gap-3">
          <span>Refund to customer</span>
          <span>{rupiah(refund)}</span>
        </p>
      )}
      <StatusControls order={order} />
    </li>
  );
}
