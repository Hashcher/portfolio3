"use client";

import { formatTimeLeft, msLeft, useNow } from "../_lib/countdown";

/** "Closes in 2d 04:10:09", or "Orders closed". Renders nothing until mounted. */
export default function Countdown({ deadline, className }: { deadline: string; className?: string }) {
  const now = useNow();
  if (now === null) return null;
  const left = msLeft(deadline, now);
  return (
    <span className={className}>
      {left > 0 ? (
        <>
          Closes in <span className="price tabular-nums">{formatTimeLeft(left)}</span>
        </>
      ) : (
        "Orders closed"
      )}
    </span>
  );
}
