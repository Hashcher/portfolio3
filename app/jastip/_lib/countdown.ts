// Orders are accepted through the end of the deadline day, in the viewer's time zone.
import { useSyncExternalStore } from "react";

function subscribe(listener: () => void) {
  const timer = setInterval(listener, 1000);
  return () => clearInterval(timer);
}

const readNow = () => Math.floor(Date.now() / 1000) * 1000;

/** Current time in ms, ticking every second. null during server render and hydration. */
export function useNow(): number | null {
  return useSyncExternalStore<number | null>(subscribe, readNow, () => null);
}

/** Milliseconds until orders close; 0 once closed. */
export function msLeft(orderDeadline: string, now: number): number {
  const closes = new Date(orderDeadline + "T00:00:00");
  closes.setDate(closes.getDate() + 1);
  return Math.max(0, closes.getTime() - now);
}

export function formatTimeLeft(ms: number): string {
  const total = Math.floor(ms / 1000);
  const days = Math.floor(total / 86400);
  const pad = (n: number) => String(n).padStart(2, "0");
  const clock = `${pad(Math.floor(total / 3600) % 24)}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
  return days > 0 ? `${days}d ${clock}` : clock;
}
