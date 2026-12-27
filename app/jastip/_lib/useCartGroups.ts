// The cart split by trip, with each trip's current data.
import { useCart, type CartLine } from "./cart";
import { useSavedTrips } from "./share";
import { useData } from "./store";
import type { Item, Trip } from "./types";

export interface CartGroup {
  tripId: string;
  trip: Trip | null; // null when the trip is no longer known
  items: Item[]; // visible items of the trip
  lines: CartLine[];
}

/** null during server render and hydration. */
export function useCartGroups(): CartGroup[] | null {
  const lines = useCart();
  const data = useData();
  const saved = useSavedTrips();
  if (!lines || !data || !saved) return null;
  return [...new Set(lines.map((l) => l.tripId))].map((tripId) => {
    const local = data.trips.find((t) => t.id === tripId);
    const shared = saved.find((s) => s.trip.id === tripId);
    const items = local ? data.items : (shared?.items ?? []);
    return {
      tripId,
      trip: local ?? shared?.trip ?? null,
      items: items.filter((i) => i.tripId === tripId && !i.hidden),
      lines: lines.filter((l) => l.tripId === tripId),
    };
  });
}
