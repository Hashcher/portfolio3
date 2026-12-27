"use client";

import Link from "next/link";
import { rupiah } from "../_lib/format";
import { useOrders } from "../_lib/orders";
import { STATUS_LABELS } from "../_lib/rules";

const muted = { color: "var(--muted)" };

export default function OrdersPage() {
  const data = useOrders();
  if (!data) return <p style={muted}>Loading orders…</p>;

  const orders = [...data.orders].sort((a, b) => b.history[0].at - a.history[0].at);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-medium">My orders</h1>
      {orders.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="font-medium">No orders yet</p>
          <Link href="/jastip/shop" className="btn mt-4">
            Browse trips
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {orders.map((order) => (
            <li key={order.id}>
              <Link href={`/jastip/orders/${order.id}`} className="card flex flex-wrap justify-between gap-3 p-4">
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="font-medium break-all">{order.id}</span>
                  <span className="text-sm break-words">{order.route}</span>
                  <span className="text-sm" style={muted}>
                    Ordered {new Date(order.history[0].at).toLocaleDateString("en-GB", { dateStyle: "medium" })}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <span className="badge">{STATUS_LABELS[order.status]}</span>
                  <span className="price">{rupiah(order.totals.total)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
