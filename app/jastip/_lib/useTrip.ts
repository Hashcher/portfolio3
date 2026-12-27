// One trip as a customer sees it, shared by the trip page and the item page.
import { useEffect } from "react";
import { rememberSharedTrip, useLinkedTrip, useSavedTrips } from "./share";
import { useData } from "./store";
import type { Item, Trip } from "./types";

export type CustomerTrip =
  | { status: "loading" }
  | { status: "missing"; linkBroken: boolean }
  | {
      status: "ready";
      trip: Trip;
      items: Item[]; // visible items only
      stale: boolean; // the link was damaged, so this is an earlier saved copy
      hash: string; // append to in-trip links so the shared data survives blocked storage
    };

export function useTrip(id: string): CustomerTrip {
  const data = useData();
  const saved = useSavedTrips();
  const link = useLinkedTrip();

  const localTrip = data?.trips.find((t) => t.id === id);
  const linked = link.shared?.trip.id === id ? link.shared : null;
  const toRemember = data && !localTrip ? linked : null;

  useEffect(() => {
    if (toRemember) rememberSharedTrip(toRemember);
  }, [toRemember]);

  if (!data || !saved) return { status: "loading" };

  // Own data first (it has photos), then the link, then an earlier visit.
  const shared = linked ?? saved.find((s) => s.trip.id === id);
  const trip = localTrip ?? shared?.trip;
  const linkBroken = link.present && !linked;
  if (!trip) return { status: "missing", linkBroken };

  const items = (localTrip ? data.items : (shared?.items ?? [])).filter((i) => i.tripId === id && !i.hidden);
  const hash = linked && typeof window !== "undefined" ? window.location.hash : "";
  return { status: "ready", trip, items, stale: linkBroken && !localTrip, hash };
}
