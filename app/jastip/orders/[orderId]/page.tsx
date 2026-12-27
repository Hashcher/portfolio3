"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import PriceBreakdown from "../../_components/PriceBreakdown";
import { rupiah } from "../../_lib/format";
import { receiveOrder, useOrders } from "../../_lib/orders";
import type { LineState, Order } from "../../_lib/orderTypes";
import { PAYMENT_METHODS, refundAmount, STATUS_LABELS, STEPS } from "../../_lib/rules";

const muted = { color: "var(--muted)" };

const LINE_LABELS: Record<LineState, string> = {
  pending: "Not bought yet",
  bought: "Bought",
  soldOut: "Sold out, refunded",
};

const date = (at: number) => new Date(at).toLocaleDateString("en-GB", { dateStyle: "medium" });

function PlacedBanner() {
  if (useSearchParams().get("placed") !== "1") return null;
  return (
    <p role="status" className="card border-l-4 p-4 font-medium" style={{ borderColor: "var(--teal)" }}>
      Payment successful. Your order has been placed.
    </p>
  );
}

export default function OrderPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const data = useOrders();
  if (!data) return <p style={muted}>Loading order…</p>;

  const order = data.orders.find((o) => o.id === orderId);
  if (!order) {
    return (
      <div className="card p-8 text-center">
        <h1 className="text-lg font-medium">Order not found</h1>
        <p className="mt-2 text-sm" style={muted}>
          This order does not exist in this browser.
        </p>
        <Link href="/jastip/orders" className="btn mt-4">
          My orders
        </Link>
      </div>
    );
  }

  const refund = refundAmount(order);
  const { delivery } = order;

  return (
    <div className="flex flex-col gap-4">
      <Link href="/jastip/orders" className="self-start text-sm hover:underline">
        ← My orders
      </Link>

      <Suspense fallback={null}>
        <PlacedBanner />
      </Suspense>

      <section className="card flex flex-col items-start gap-2 p-4">
        <h1 className="text-xl font-medium break-all">Order {order.id}</h1>
        <p className="text-sm break-words">{order.route}</p>
        <span className="badge">{STATUS_LABELS[order.status]}</span>
      </section>

      <Progress key={order.id} order={order} />

      <section className="card p-4">
        <h2 className="mb-2 font-medium">Items</h2>
        <ul className="flex flex-col gap-3 text-sm">
          {order.lines.map((line) => {
            const receipt = line.receiptId ? data.receipts[line.receiptId] : undefined;
            return (
              <li key={`${line.itemId}:${line.size}`} className="flex flex-col gap-1">
                <span className="break-words">
                  {line.qty} × {line.name}
                  {line.size && `, size ${line.size}`}
                </span>
                <span style={muted}>
                  {rupiah(line.price)} + {rupiah(line.fee)} jastip fee each
                </span>
                <span className="badge self-start">{LINE_LABELS[line.state]}</span>
                {receipt?.startsWith("data:image/") && (
                  // eslint-disable-next-line @next/next/no-img-element -- data URL from localStorage
                  <img src={receipt} alt={`Receipt for ${line.name}`} className="max-h-64 max-w-full self-start" />
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card p-4">
        <h2 className="mb-2 font-medium">Delivery details</h2>
        <address className="text-sm break-words not-italic">
          {delivery.name}
          <br />
          {delivery.phone}
          <br />
          {delivery.address}
          <br />
          {delivery.city} {delivery.postalCode}
        </address>
      </section>

      <section className="card flex flex-col gap-2 p-4">
        <h2 className="font-medium">Payment ({PAYMENT_METHODS[order.payment]})</h2>
        <PriceBreakdown totals={order.totals} />
        {refund > 0 && (
          <p className="flex justify-between gap-3 border-t border-(--line) pt-2 font-medium">
            <span>Refunded for sold-out items</span>
            <span className="price tabular-nums">{rupiah(refund)}</span>
          </p>
        )}
      </section>
    </div>
  );
}

function Progress({ order }: { order: Order }) {
  const [error, setError] = useState("");
  const reached = (status: string) => order.history.find((h) => h.status === status);
  const cancelled = reached("cancelled");

  function confirm() {
    try {
      receiveOrder(order.id);
      setError("");
    } catch {
      setError("Could not confirm receipt. Please reload and try again.");
    }
  }

  return (
    <section className="card flex flex-col items-start gap-3 p-4">
      <h2 className="font-medium">Progress</h2>
      {order.status === "cancelled" && (
        <p className="error">
          This order was cancelled{cancelled && ` on ${date(cancelled.at)}`} and refunded because every item was sold out.
        </p>
      )}
      <ol className="flex flex-col gap-2 text-sm">
        {STEPS.map((step) => {
          const entry = reached(step);
          return (
            <li key={step} aria-current={order.status === step ? "step" : undefined} style={entry ? undefined : muted}>
              <span aria-hidden style={{ color: entry ? "var(--teal)" : "var(--line)" }}>
                ●{" "}
              </span>
              <span className={order.status === step ? "font-medium" : undefined}>{STATUS_LABELS[step]}</span>
              {entry && <span style={muted}> · {date(entry.at)}</span>}
            </li>
          );
        })}
      </ol>
      {order.status === "shipped" && (
        <button type="button" className="btn" onClick={confirm}>
          Confirm receipt
        </button>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
