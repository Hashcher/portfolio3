"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import ShareButtons from "../../_components/ShareButtons";
import { comingFrom, formatDate, isOpen } from "../../_lib/format";
import { useOrders } from "../../_lib/orders";
import { saveItem, useData } from "../../_lib/store";
import type { Item } from "../../_lib/types";
import ItemCard from "./ItemCard";
import ItemForm from "./ItemForm";

export default function TripPage() {
  const { id } = useParams<{ id: string }>();
  // Keyed so form and error state never carry over between trips.
  return <TripView key={id} id={id} />;
}

function TripView({ id }: { id: string }) {
  const data = useData();
  const orderData = useOrders();
  // null = form closed, "new" = adding, otherwise the id of the item being edited
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState("");

  if (!data) return <p className="py-10 text-center text-sm text-gray-500">Loading…</p>;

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

  const items = data.items.filter((i) => i.tripId === trip.id);
  const editedItem = items.find((i) => i.id === editing);
  const hiddenCount = items.filter((i) => i.hidden).length;
  const open = isOpen(trip.orderDeadline);
  const orderCount = orderData?.orders.filter((o) => o.tripId === trip.id).length ?? 0;

  function toggleHidden(item: Item) {
    setError("");
    try {
      saveItem({ ...item, hidden: !item.hidden });
    } catch {
      setError("Could not save the change: your browser's storage is full.");
    }
  }

  const facts = [
    ["Coming from", comingFrom(trip)],
    ["Returns", formatDate(trip.returnDate)],
    ["Order deadline", formatDate(trip.orderDeadline)],
    ["Weight limit", `${trip.kgLimit.toLocaleString("id-ID")} kg`],
  ];

  return (
    <div className="space-y-4">
      <Link href="/jastip/trips" className="text-sm text-gray-500 hover:underline">
        ← My trips
      </Link>

      <section className="card space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="break-words text-xl font-semibold">
            {comingFrom(trip)} → {trip.toCity}
          </h1>
          <span className="badge">{open ? "Open for orders" : "Orders closed"}</span>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-gray-500">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <ShareButtons trip={trip} items={items} />
      </section>

      <Link href={`/jastip/trips/${trip.id}/orders`} className="btn-outline w-full">
        Incoming orders ({orderCount})
      </Link>

      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">
          Items ({items.length})
          {hiddenCount > 0 && (
            <span className="ml-1 text-sm font-normal text-gray-500">· {hiddenCount} hidden</span>
          )}
        </h2>
        {editing === null && items.length > 0 && (
          <button type="button" className="btn" onClick={() => setEditing("new")}>
            + Add item
          </button>
        )}
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {editing !== null && (
        <ItemForm
          key={editing}
          tripId={trip.id}
          item={editedItem}
          onDone={() => setEditing(null)}
        />
      )}

      {items.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {items.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              onEdit={() => setEditing(item.id)}
              onToggleHidden={() => toggleHidden(item)}
            />
          ))}
        </ul>
      ) : (
        editing === null && (
          <div className="card space-y-3 p-8 text-center">
            <p className="text-sm text-gray-500">
              No items yet. Add what you can buy for customers on this trip.
            </p>
            <button type="button" className="btn" onClick={() => setEditing("new")}>
              + Add your first item
            </button>
          </div>
        )
      )}
    </div>
  );
}
