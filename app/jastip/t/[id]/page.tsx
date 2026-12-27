"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import Countdown from "../../_components/Countdown";
import { qtyInCart, useCart } from "../../_lib/cart";
import { msLeft, useNow } from "../../_lib/countdown";
import { comingFrom, formatDate, isOpen, rupiah } from "../../_lib/format";
import type { Item } from "../../_lib/types";
import { useTrip } from "../../_lib/useTrip";

export default function CustomerTripPage() {
  const { id } = useParams<{ id: string }>();
  const view = useTrip(id);
  const lines = useCart();
  const now = useNow();

  if (view.status === "loading") return <p style={{ color: "var(--muted)" }}>Loading trip…</p>;

  if (view.status === "missing") {
    return (
      <div className="card p-8 text-center">
        <h1 className="text-lg font-medium">{view.linkBroken ? "This link is incomplete or damaged" : "Trip not found"}</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
          Ask the traveller to send you the full trip link again.
        </p>
        <Link href="/jastip/shop" className="btn mt-4">
          Browse trips
        </Link>
      </div>
    );
  }

  const { trip, items, stale, hash } = view;
  const open = now === null ? isOpen(trip.orderDeadline) : msLeft(trip.orderDeadline, now) > 0;

  return (
    <div className="flex flex-col gap-4">
      {stale && (
        <p className="error">This link is damaged, so you are seeing an earlier saved copy of the trip.</p>
      )}

      <section className="card p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h1 className="break-words text-xl font-medium">
            {comingFrom(trip)} → {trip.toCity}
          </h1>
          <span className="badge">{open ? "Open for orders" : "Orders closed"}</span>
        </div>
        {open && (
          <p className="mt-3 text-lg font-medium">
            <Countdown deadline={trip.orderDeadline} />
          </p>
        )}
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
            <ItemCard
              key={item.id}
              item={item}
              href={`/jastip/t/${encodeURIComponent(id)}/i/${encodeURIComponent(item.id)}${hash}`}
              chosen={lines ? qtyInCart(lines, trip.id, item.id) : 0}
            />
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

function ItemCard({ item, href, chosen }: { item: Item; href: string; chosen: number }) {
  return (
    <li className="card flex min-w-0 flex-col overflow-hidden">
      <Link href={href} className="flex flex-1 flex-col">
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
          {chosen > 0 && <p className="price">{chosen} chosen</p>}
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
      </Link>
    </li>
  );
}
