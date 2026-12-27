"use client";

import Link from "next/link";
import { comingFrom, formatDate, isOpen } from "../_lib/format";
import { useSavedTrips } from "../_lib/share";
import { useData } from "../_lib/store";

export default function ShopPage() {
  const data = useData();
  const saved = useSavedTrips();

  if (!data || !saved) return <p style={{ color: "var(--muted)" }}>Loading trips…</p>;

  const own = data.trips.map((trip) => ({
    trip,
    items: data.items.filter((i) => i.tripId === trip.id && !i.hidden),
  }));
  const ownIds = new Set(data.trips.map((t) => t.id));
  const trips = [...own, ...saved.filter((s) => !ownIds.has(s.trip.id))].sort((a, b) => {
    const aOpen = isOpen(a.trip.orderDeadline);
    if (aOpen !== isOpen(b.trip.orderDeadline)) return aOpen ? -1 : 1;
    // Open: closing soonest first. Closed: most recently closed first.
    const order = a.trip.orderDeadline.localeCompare(b.trip.orderDeadline);
    return aOpen ? order : -order;
  });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-medium">Browse trips</h1>
      {trips.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="font-medium">No trips here yet</p>
          <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
            Open the trip link a traveller sent you on WhatsApp or Instagram. The trip will then be listed here.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {trips.map(({ trip, items }) => {
            const open = isOpen(trip.orderDeadline);
            return (
              <li key={trip.id} className="min-w-0">
                <Link href={`/jastip/t/${trip.id}`} className="card flex h-full flex-col gap-2 p-4">
                  <span className="badge self-start">{open ? "Open for orders" : "Orders closed"}</span>
                  <span className="break-words text-base font-medium">
                    {comingFrom(trip)} → {trip.toCity}
                  </span>
                  <span className="text-sm" style={{ color: "var(--muted)" }}>
                    Returns {formatDate(trip.returnDate)}
                  </span>
                  <span className="text-sm">Order by {formatDate(trip.orderDeadline)}</span>
                  <span className="price text-sm">
                    {items.length} {items.length === 1 ? "item" : "items"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
