"use client";

// Browser-only persistence (localStorage). There is no backend yet.
import { useSyncExternalStore } from "react";
import type { Data, Item, Role, Trip } from "./types";

const KEY = "jastip:v2";
const EMPTY: Data = { role: null, trips: [], items: [] };
const listeners = new Set<() => void>();
let cache: Data | null = null;

// v1 trips had origin (home), destination (abroad) and a departure date, but no country.
function upgrade(old: string | null): Partial<Data> {
  const data = JSON.parse(old ?? "{}");
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const trips = data.trips?.map(({ origin, destination, departDate: _, ...trip }: Record<string, string>) => ({
    ...trip,
    fromCity: destination,
    fromCountry: "",
    toCity: origin,
  }));
  return { ...data, trips: trips ?? [] };
}

function read(): Data {
  if (cache) return cache;
  try {
    const saved = localStorage.getItem(KEY);
    cache = { ...EMPTY, ...(saved ? JSON.parse(saved) : upgrade(localStorage.getItem("jastip:v1"))) };
  } catch {
    cache = EMPTY;
  }
  return cache!;
}

// Throws if the browser refuses the write (storage full), leaving state unchanged.
function write(next: Data) {
  localStorage.setItem(KEY, JSON.stringify(next));
  cache = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** null during server render and hydration; render a loading state then. */
export function useData(): Data | null {
  return useSyncExternalStore<Data | null>(subscribe, read, () => null);
}

export const newId = () => Math.random().toString(36).slice(2, 10);

export function setRole(role: Role | null) {
  write({ ...read(), role });
}

export function saveTrip(trip: Trip) {
  const data = read();
  write({ ...data, trips: [...data.trips.filter((t) => t.id !== trip.id), trip] });
}

export function saveItem(item: Item) {
  const data = read();
  const exists = data.items.some((i) => i.id === item.id);
  const items = exists
    ? data.items.map((i) => (i.id === item.id ? item : i))
    : [...data.items, item];
  write({ ...data, items });
}
