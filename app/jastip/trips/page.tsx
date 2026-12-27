"use client";

import Link from "next/link";
import { comingFrom, formatDate, isOpen } from "../_lib/format";
import { useData } from "../_lib/store";

export default function TripsPage() {
  const data = useData();

  if (!data) return <p className="py-16 text-center text-sm text-gray-500">Loading…</p>;

  // Open trips first (nearest deadline on top), then closed ones (most recent first).
  const trips = [...data.trips].sort((a, b) => {
    const open = isOpen(a.orderDeadline);
    if (open !== isOpen(b.orderDeadline)) return open ? -1 : 1;
    return (open ? 1 : -1) * a.orderDeadline.localeCompare(b.orderDeadline);
  });

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-xl font-medium">My trips</h1>
        {trips.length > 0 && (
          <Link href="/jastip/trips/new" className="btn">
            + New trip
          </Link>
        )}
      </div>

      {trips.length === 0 ? (
        <div className="card px-6 py-12 text-center">
          <p className="text-lg font-medium">No trips yet</p>
          <p className="mx-auto mt-1 mb-5 max-w-sm text-sm" style={{ color: "var(--muted)" }}>
            Create a trip with your route, dates and luggage limit, then add the items you can bring back.
          </p>
          <Link href="/jastip/trips/new" className="btn">
            Create your first trip
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {trips.map((trip) => {
            const open = isOpen(trip.orderDeadline);
            const count = data.items.filter((i) => i.tripId === trip.id).length;
            return (
              <li key={trip.id}>
                <Link href={`/jastip/trips/${trip.id}`} className="card block p-4 transition hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="min-w-0 font-medium break-words">
                      {comingFrom(trip)} <span style={{ color: "var(--brand)" }}>→</span> {trip.toCity}
                    </h2>
                    <span
                      className="badge shrink-0"
                      style={open ? undefined : { borderColor: "var(--muted)", color: "var(--muted)" }}
                    >
                      {open ? "Open" : "Closed"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
                    Returns {formatDate(trip.returnDate)}
                  </p>
                  <dl
                    className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t pt-3 text-xs"
                    style={{ borderColor: "var(--line)" }}
                  >
                    <div className="flex gap-1">
                      <dt style={{ color: "var(--muted)" }}>Order by</dt>
                      <dd>{formatDate(trip.orderDeadline)}</dd>
                    </div>
                    <div className="flex gap-1">
                      <dt style={{ color: "var(--muted)" }}>Limit</dt>
                      <dd>{trip.kgLimit} kg</dd>
                    </div>
                    <div className="flex gap-1">
                      <dt style={{ color: "var(--muted)" }}>Items</dt>
                      <dd>{count}</dd>
                    </div>
                  </dl>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
