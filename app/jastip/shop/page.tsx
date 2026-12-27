"use client";

import Link from "next/link";
import Countdown from "../_components/Countdown";
import { msLeft, useNow } from "../_lib/countdown";
import { comingFrom, formatDate } from "../_lib/format";
import { useSavedTrips } from "../_lib/share";
import { useData } from "../_lib/store";
import type { Item, Trip } from "../_lib/types";

function TripCard({ trip, items, open }: { trip: Trip; items: Item[]; open: boolean }) {
  return (
    <li className="min-w-0">
      <Link href={`/jastip/t/${trip.id}`} className="card flex h-full flex-col gap-2 p-4">
        <span className="badge self-start">{open ? "Open for orders" : "Orders closed"}</span>
        <span className="break-words text-base font-medium">
          {comingFrom(trip)} → {trip.toCity}
        </span>
        <span className="text-sm" style={{ color: "var(--muted)" }}>
          Returns {formatDate(trip.returnDate)}
        </span>
        <span className="text-sm">Order by {formatDate(trip.orderDeadline)}</span>
        {open && <Countdown deadline={trip.orderDeadline} className="text-sm" />}
        <span className="price text-sm">
          {items.length} {items.length === 1 ? "item" : "items"}
        </span>
      </Link>
    </li>
  );
}

export default function ShopPage() {
  const data = useData();
  const saved = useSavedTrips();
  const now = useNow();

  if (!data || !saved || now === null) return <p style={{ color: "var(--muted)" }}>Loading trips…</p>;

  const own = data.trips.map((trip) => ({
    trip,
    items: data.items.filter((i) => i.tripId === trip.id && !i.hidden),
  }));
  const ownIds = new Set(data.trips.map((t) => t.id));
  const trips = [...own, ...saved.filter((s) => !ownIds.has(s.trip.id))];
  // Open: closing soonest first. Closed: most recently closed first.
  const open = trips
    .filter(({ trip }) => msLeft(trip.orderDeadline, now) > 0)
    .sort((a, b) => a.trip.orderDeadline.localeCompare(b.trip.orderDeadline));
  const closed = trips
    .filter(({ trip }) => msLeft(trip.orderDeadline, now) === 0)
    .sort((a, b) => b.trip.orderDeadline.localeCompare(a.trip.orderDeadline));

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-medium">Browse trips</h1>
      {open.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="font-medium">No open trips right now</p>
          <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
            Open a new trip link a traveller sent you on WhatsApp or Instagram. The trip will then be listed here.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {open.map(({ trip, items }) => (
            <TripCard key={trip.id} trip={trip} items={items} open />
          ))}
        </ul>
      )}
      {closed.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm" style={{ color: "var(--muted)" }}>
            Closed trips ({closed.length})
          </summary>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {closed.map(({ trip, items }) => (
              <TripCard key={trip.id} trip={trip} items={items} open={false} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
