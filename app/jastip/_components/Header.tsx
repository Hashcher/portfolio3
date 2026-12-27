"use client";

import Link from "next/link";
import { useData } from "../_lib/store";

export default function Header() {
  const role = useData()?.role;
  return (
    <header style={{ background: "linear-gradient(-180deg, #f53d2d, #ff6633)" }} className="text-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
        <Link href="/jastip" className="text-2xl font-semibold tracking-tight">
          titip<span style={{ color: "#ffe97a" }}>.in</span>
        </Link>
        {role && (
          <nav className="flex items-center gap-4 text-sm">
            <Link href={role === "traveller" ? "/jastip/trips" : "/jastip/shop"} className="hover:opacity-80">
              {role === "traveller" ? "My trips" : "Browse trips"}
            </Link>
            <Link href="/jastip" className="rounded-full border border-white/60 px-3 py-1 hover:bg-white/10">
              {role === "traveller" ? "Traveller" : "Customer"} · switch
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
