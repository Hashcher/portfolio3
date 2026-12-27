"use client";

import { useState } from "react";
import { comingFrom, formatDate } from "../_lib/format";
import { sharePath } from "../_lib/share";
import type { Item, Trip } from "../_lib/types";

export default function ShareButtons({ trip, items }: { trip: Trip; items: Item[] }) {
  const [message, setMessage] = useState("");
  const [manualLink, setManualLink] = useState("");

  const link = () => window.location.origin + sharePath(trip, items);
  const caption = () =>
    `Jastip from ${comingFrom(trip)} to ${trip.toCity}! Order by ${formatDate(trip.orderDeadline)}.`;

  function reset() {
    setMessage("");
    setManualLink("");
  }

  async function copy(success: string) {
    const url = link();
    try {
      await navigator.clipboard.writeText(url);
      setMessage(success);
    } catch {
      setMessage("Could not copy automatically. Select the link below and copy it.");
      setManualLink(url);
    }
  }

  function whatsApp() {
    reset();
    const text = `${caption()}\n${link()}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  async function instagram() {
    reset();
    if (navigator.share) {
      try {
        await navigator.share({ title: "titip.in trip", text: caption(), url: link() });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return; // closed the share sheet
      }
    }
    await copy("Link copied. Instagram can't receive it directly, so open Instagram and paste it into a DM or your bio.");
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={whatsApp}>
          Share to WhatsApp
        </button>
        <button type="button" className="btn-outline" onClick={instagram}>
          Share to Instagram
        </button>
        <button
          type="button"
          className="btn-outline"
          onClick={() => {
            reset();
            copy("Link copied.");
          }}
        >
          Copy link
        </button>
      </div>
      <p className="text-xs" style={{ color: "var(--muted)" }}>
        Instagram opens your device&apos;s share menu where available; otherwise the link is copied for you to paste.
        Photos are not included in shared links.
      </p>
      <p role="status" className="text-sm">
        {message}
      </p>
      {manualLink && (
        <input
          className="input"
          readOnly
          value={manualLink}
          aria-label="Trip link"
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </div>
  );
}
