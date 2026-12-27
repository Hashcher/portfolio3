"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import PriceBreakdown from "../../_components/PriceBreakdown";
import { useNow } from "../../_lib/countdown";
import { saveDelivery, useDelivery, useOrders } from "../../_lib/orders";
import type { Delivery } from "../../_lib/orderTypes";
import { breakdown, checkoutProblems, pricedLines, validateDelivery } from "../../_lib/rules";
import { useCartGroups } from "../../_lib/useCartGroups";

const muted = { color: "var(--muted)" };

const FIELDS: { key: keyof Delivery; label: string; autoComplete: string; inputMode?: "tel" | "numeric" }[] = [
  { key: "name", label: "Name", autoComplete: "name" },
  { key: "phone", label: "Phone", autoComplete: "tel", inputMode: "tel" },
  { key: "address", label: "Address", autoComplete: "street-address" },
  { key: "city", label: "City", autoComplete: "address-level2" },
  { key: "postalCode", label: "Postal code", autoComplete: "postal-code", inputMode: "numeric" },
];

export default function CheckoutPage() {
  const { tripId } = useParams<{ tripId: string }>();
  const router = useRouter();
  const groups = useCartGroups();
  const data = useOrders();
  const saved = useDelivery();
  const now = useNow();
  const [draft, setDraft] = useState<Delivery | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Delivery, string>>>({});
  const [saveError, setSaveError] = useState("");

  if (!groups || !data || !saved || now === null) return <p style={muted}>Loading checkout…</p>;

  const group = groups.find((g) => g.tripId === tripId);
  const trip = group?.trip;
  const problems =
    group && trip
      ? checkoutProblems({ trip, items: group.items, cart: group.lines, orders: data.orders, now })
      : [group ? "This trip is no longer available." : "You have nothing to check out for this trip."];

  if (!group || !trip || problems.length > 0) {
    return (
      <div className="card p-8 text-center">
        <h1 className="text-lg font-medium">You cannot check out yet</h1>
        <ul className="error mt-2" role="alert">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <Link href="/jastip/cart" className="btn mt-4">
          Back to cart
        </Link>
      </div>
    );
  }

  const delivery = draft ?? saved;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const found = validateDelivery(delivery);
    setErrors(found);
    setSaveError("");
    if (Object.keys(found).length > 0) return;
    try {
      saveDelivery(delivery);
    } catch {
      setSaveError("Could not save your details. Your browser's storage may be full or blocked.");
      return;
    }
    router.push(`/jastip/checkout/${encodeURIComponent(tripId)}/pay`);
  }

  return (
    <div className="flex flex-col gap-4">
      <Link href="/jastip/cart" className="self-start text-sm hover:underline">
        ← Back to cart
      </Link>
      <h1 className="text-xl font-medium">Checkout</h1>

      <section className="card p-4">
        <PriceBreakdown totals={breakdown(pricedLines({ trip, items: group.items, cart: group.lines }))} />
      </section>

      <form className="card flex flex-col gap-3 p-4" onSubmit={submit} noValidate>
        <h2 className="font-medium">Delivery details</h2>
        {FIELDS.map(({ key, label, autoComplete, inputMode }) => (
          <div key={key}>
            <label className="field">
              {label}
              <input
                className="input"
                name={key}
                autoComplete={autoComplete}
                inputMode={inputMode}
                required
                value={delivery[key]}
                aria-invalid={!!errors[key]}
                aria-describedby={errors[key] ? `${key}-error` : undefined}
                onChange={(e) => setDraft({ ...delivery, [key]: e.target.value })}
              />
            </label>
            {errors[key] && (
              <p id={`${key}-error`} className="error">
                {errors[key]}
              </p>
            )}
          </div>
        ))}
        {saveError && (
          <p className="error" role="alert">
            {saveError}
          </p>
        )}
        <button type="submit" className="btn self-end">
          Continue to payment
        </button>
      </form>
    </div>
  );
}
