"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { setRole, useData } from "./_lib/store";
import type { Role } from "./_lib/types";

const CHOICES: { role: Role; title: string; text: string; points: string[]; href: string; action: string }[] = [
  {
    role: "traveller",
    title: "Traveller",
    text: "I am going abroad and can buy things for others.",
    points: ["Post your route and dates", "List items with your jastip fee", "Set a weight limit for your luggage"],
    href: "/jastip/trips",
    action: "Continue as traveller",
  },
  {
    role: "customer",
    title: "Customer",
    text: "I want something bought for me from abroad.",
    points: ["Browse travellers' trips", "See prices and fees upfront", "Order before the deadline"],
    href: "/jastip/shop",
    action: "Continue as customer",
  },
];

export default function JastipHome() {
  const data = useData();
  const router = useRouter();
  const [error, setError] = useState("");

  if (!data) return <p className="py-16 text-center text-sm text-gray-500">Loading…</p>;

  function choose(role: Role, href: string) {
    try {
      setRole(role);
    } catch {
      setError("Could not save your choice. Your browser storage may be full or blocked.");
      return;
    }
    router.push(href);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-center text-2xl font-medium">How will you use titip.in?</h1>
      <p className="mt-1 text-center text-sm" style={{ color: "var(--muted)" }}>
        You can switch at any time.
      </p>
      {error && (
        <p role="alert" className="error mt-3 text-center">
          {error}
        </p>
      )}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {CHOICES.map((c) => {
          const current = data.role === c.role;
          return (
            <button
              key={c.role}
              type="button"
              onClick={() => choose(c.role, c.href)}
              className="card flex cursor-pointer flex-col items-start border-2 p-5 text-left transition hover:-translate-y-0.5 hover:shadow-md"
              style={{ borderColor: current ? "var(--brand)" : "transparent" }}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="text-xl font-medium" style={{ color: "var(--brand)" }}>
                  {c.title}
                </span>
                {current && <span className="badge">Current choice</span>}
              </span>
              <span className="mt-2 text-sm">{c.text}</span>
              <span className="mt-3 mb-5 flex flex-col gap-1 text-sm" style={{ color: "var(--muted)" }}>
                {c.points.map((p) => (
                  <span key={p}>✓ {p}</span>
                ))}
              </span>
              <span className="btn mt-auto w-full">{c.action}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
