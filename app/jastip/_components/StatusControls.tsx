"use client";

import { useState } from "react";
import { advanceOrder } from "../_lib/orders";
import type { Order, Status } from "../_lib/orderTypes";
import { nextStatus, STATUS_LABELS } from "../_lib/rules";

// STATUS_LABELS is written for the customer.
const label = (status: Status) => (status === "shipped" ? "Shipped to customer" : STATUS_LABELS[status]);

/** Traveller's controls for moving one order along. */
export default function StatusControls({ order }: { order: Order }) {
  const [error, setError] = useState("");
  const next = nextStatus(order);
  const blocked = next === "in_transit" && order.lines.some((l) => l.state === "pending");

  function advance() {
    try {
      advanceOrder(order.id);
      setError("");
    } catch (e) {
      // Rule errors are readable; storage errors are DOMExceptions.
      setError(e instanceof DOMException ? "Could not save: your browser's storage is full or blocked." : (e as Error).message);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2 text-sm">
      <span>
        Status: <strong className="font-medium">{label(order.status)}</strong>
      </span>
      {next && (
        <button type="button" className="btn" disabled={blocked} onClick={advance}>
          Mark as {label(next).toLowerCase()}
        </button>
      )}
      {blocked && <span style={{ color: "var(--muted)" }}>Mark every item as bought or sold out first.</span>}
      {order.status === "shipped" && (
        <span style={{ color: "var(--muted)" }}>Waiting for the customer to confirm receipt.</span>
      )}
      {error && (
        <span role="alert" className="error">
          {error}
        </span>
      )}
    </div>
  );
}
