// Share links without a backend: the trip travels in the URL fragment (#d=...),
// which browsers never send to the server. Everything decoded here is untrusted.
import { useMemo, useSyncExternalStore } from "react";
import type { Item, Trip } from "./types";

export interface SharedTrip {
  trip: Trip;
  items: Item[];
}

const VERSION = 2;
const MAX_LENGTH = 500_000; // characters of encoded data
const MAX_ITEMS = 200;

/** Path plus fragment for the customer page. Photos and hidden items are left out. */
export function sharePath(trip: Trip, items: Item[]): string {
  return `/jastip/t/${encodeURIComponent(trip.id)}#d=${encode(trip, items)}`;
}

function encode(trip: Trip, items: Item[]): string {
  // Positional arrays rather than objects, to keep the link short.
  const payload = [
    VERSION,
    [trip.id, trip.fromCity, trip.fromCountry, trip.toCity, trip.returnDate, trip.orderDeadline, trip.kgLimit],
    items
      .filter((i) => i.tripId === trip.id && !i.hidden)
      .map((i) => [i.name, i.price, i.fee, i.weightGrams, i.sizes, i.maxQty, i.id]),
  ];
  let binary = "";
  for (const byte of new TextEncoder().encode(JSON.stringify(payload))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const isText = (v: unknown): v is string => typeof v === "string" && v.length <= 300;
const isAmount = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e12;
const isDate = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

function decode(data: string): SharedTrip | null {
  if (!data || data.length > MAX_LENGTH) return null;
  try {
    const binary = atob(data.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const payload: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!Array.isArray(payload) || payload[0] !== VERSION) return null;

    const [, t, list] = payload;
    if (!Array.isArray(t) || !Array.isArray(list) || list.length > MAX_ITEMS) return null;
    const [id, fromCity, fromCountry, toCity, returnDate, orderDeadline, kgLimit] = t;
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
    if (!isText(fromCity) || !isText(fromCountry) || !isText(toCity) || !isAmount(kgLimit)) return null;
    if (!isDate(returnDate) || !isDate(orderDeadline)) return null;

    const items: Item[] = [];
    for (const [index, row] of list.entries()) {
      if (!Array.isArray(row)) return null;
      const [name, price, fee, weightGrams, sizes, maxQty, itemId] = row;
      if (!isText(name) || !isAmount(price) || !isAmount(fee) || !isAmount(weightGrams) || !isAmount(maxQty)) return null;
      if (!Array.isArray(sizes) || sizes.length > 50 || !sizes.every(isText)) return null;
      items.push({
        // Links made before ids were included fall back to the position.
        id: typeof itemId === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(itemId) ? itemId : `${id}-${index}`,
        tripId: id,
        name,
        photo: "",
        price,
        fee,
        weightGrams,
        sizes,
        maxQty,
        hidden: false,
      });
    }
    return {
      trip: { id, fromCity, fromCountry, toCity, returnDate, orderDeadline, kgLimit, createdAt: 0 },
      items,
    };
  } catch {
    return null;
  }
}

// Trips opened from a link are remembered so "Browse trips" can list them. They
// are kept apart from the store so they never appear as the user's own trips.
const SAVED_KEY = "jastip:shared:v2";
const listeners = new Set<() => void>();

function readSaved(): string {
  try {
    return localStorage.getItem(SAVED_KEY) ?? "{}";
  } catch {
    return "{}";
  }
}

function parseSaved(raw: string): Record<string, string> {
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([, v]) => typeof v === "string")) as Record<string, string>;
  } catch {
    return {};
  }
}

export function rememberSharedTrip({ trip, items }: SharedTrip) {
  const saved = parseSaved(readSaved());
  const data = encode(trip, items);
  if (saved[trip.id] === data) return;
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify({ ...saved, [trip.id]: data }));
    listeners.forEach((l) => l());
  } catch {
    // Storage full or blocked: the link itself still works.
  }
}

function subscribeSaved(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Trips previously opened from a link. null during server render and hydration. */
export function useSavedTrips(): SharedTrip[] | null {
  const raw = useSyncExternalStore<string | null>(subscribeSaved, readSaved, () => null);
  return useMemo(
    () => (raw === null ? null : Object.values(parseSaved(raw)).flatMap((d) => decode(d) ?? [])),
    [raw],
  );
}

function subscribeHash(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

/** The trip carried by the current URL fragment, if it has a valid one. */
export function useLinkedTrip(): { present: boolean; shared: SharedTrip | null } {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");
  return useMemo(() => {
    const present = hash.startsWith("#d=");
    return { present, shared: present ? decode(hash.slice(3)) : null };
  }, [hash]);
}
