"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { comingFrom, formatDate, isOpen, rupiah } from "../../_lib/format";
import { rememberSharedTrip, useLinkedTrip, useSavedTrips } from "../../_lib/share";
import { useData } from "../../_lib/store";
import type { Item } from "../../_lib/types";

export default function CustomerTripPage() {
  const { id } = useParams<{ id: string }>();
  const data = useData();
  const saved = useSavedTrips();
  const link = useLinkedTrip();

  const localTrip = data?.trips.find((t) => t.id === id);
  const linked = link.shared?.trip.id === id ? link.shared : null;
  const toRemember = data && !localTrip ? linked : null;

  useEffect(() => {
    if (toRemember) rememberSharedTrip(toRemember);
  }, [toRemember]);

  if (!data || !saved) return <p style={{ color: "var(--muted)" }}>Loading trip…</p>;

  // Own data first (it has photos), then the link, then an earlier visit.
  const shared = linked ?? saved.find((s) => s.trip.id === id);
  const trip = localTrip ?? shared?.trip;
  const linkBroken = link.present && !linked;

  if (!trip) {
    return (
      <div className="card p-8 text-center">
        <h1 className="text-lg font-medium">{linkBroken ? "This link is incomplete or damaged" : "Trip not found"}</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
          Ask the traveller to send you the full trip link again.
        </p>
        <Link href="/jastip/shop" className="btn mt-4">
          Browse trips
        </Link>
      </div>
    );
  }

  const items = (localTrip ? data.items : (shared?.items ?? [])).filter((i) => i.tripId === id && !i.hidden);
  const open = isOpen(trip.orderDeadline);

  return (
    <div className="flex flex-col gap-4">
      {linkBroken && !localTrip && (
        <p className="error">This link is damaged, so you are seeing an earlier saved copy of the trip.</p>
      )}

      <section className="card p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h1 className="break-words text-xl font-medium">
            {comingFrom(trip)} → {trip.toCity}
          </h1>
          <span className="badge">{open ? "Open for orders" : "Orders closed"}</span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <Fact label="Coming from" value={comingFrom(trip)} />
          <Fact label="Returns" value={formatDate(trip.returnDate)} />
          <Fact label="Order deadline" value={formatDate(trip.orderDeadline)} />
          <Fact label="Luggage limit" value={`${trip.kgLimit} kg`} />
        </dl>
      </section>

      {items.length === 0 ? (
        <p className="card p-8 text-center text-sm" style={{ color: "var(--muted)" }}>
          No items listed for this trip yet.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt style={{ color: "var(--muted)" }}>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function ItemCard({ item }: { item: Item }) {
  const [showDetails, setShowDetails] = useState(false);

  return (
    <li className="card relative flex min-w-0 flex-col overflow-hidden">
      {/* Covers the whole card, so a tap anywhere on it opens the details. */}
      <button
        type="button"
        onClick={() => setShowDetails(true)}
        aria-label={`Show details of ${item.name}`}
        aria-haspopup="dialog"
        className="absolute inset-0 z-10 cursor-pointer"
      />
      {showDetails && <ItemDetails item={item} onClose={() => setShowDetails(false)} />}
      {item.photo.startsWith("data:image/") ? (
        // eslint-disable-next-line @next/next/no-img-element -- data URL from localStorage
        <img src={item.photo} alt={item.name} className="aspect-square w-full object-cover" />
      ) : (
        <div
          className="flex aspect-square w-full items-center justify-center text-sm"
          style={{ background: "var(--line)", color: "var(--muted)" }}
        >
          No photo
        </div>
      )}
      <div className="flex flex-1 flex-col gap-1 p-2 text-xs">
        <h2 className="line-clamp-2 break-words text-sm">{item.name}</h2>
        <p className="price text-base">{rupiah(item.price)}</p>
        <p>+ {rupiah(item.fee)} jastip fee</p>
        <p style={{ color: "var(--muted)" }}>
          {item.weightGrams.toLocaleString("id-ID")} g · max {item.maxQty}
        </p>
        {item.sizes.length > 0 && (
          <p className="flex flex-wrap gap-1">
            {item.sizes.map((size, i) => (
              <span key={i} className="badge">
                {size}
              </span>
            ))}
          </p>
        )}
      </div>
    </li>
  );
}

function ItemDetails({ item, onClose }: { item: Item; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // The content fills the dialog, so only a tap on the backdrop targets the dialog itself.
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      aria-label={item.name}
      className="card m-auto max-h-[90dvh] w-[min(24rem,calc(100%-2rem))] overflow-y-auto backdrop:bg-black/50"
      style={{ color: "var(--ink)" }}
    >
      {item.photo.startsWith("data:image/") && (
        // eslint-disable-next-line @next/next/no-img-element -- data URL from localStorage
        <img src={item.photo} alt={item.name} className="max-h-[50dvh] w-full object-contain" />
      )}
      <div className="flex flex-col gap-3 p-4">
        <h2 className="break-words text-lg font-medium">{item.name}</h2>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <Fact label="Price" value={rupiah(item.price)} />
          <Fact label="Jastip fee" value={rupiah(item.fee)} />
          <Fact label="Total for one" value={rupiah(item.price + item.fee)} />
          <Fact label="Weight" value={`${item.weightGrams.toLocaleString("id-ID")} g`} />
          <Fact label="Max quantity" value={String(item.maxQty)} />
          {item.sizes.length > 0 && <Fact label="Sizes" value={item.sizes.join(", ")} />}
        </dl>
        <button type="button" className="btn" onClick={() => ref.current?.close()}>
          Close
        </button>
      </div>
    </dialog>
  );
}
