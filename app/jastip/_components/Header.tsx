"use client";

import Link from "next/link";
import { useCart } from "../_lib/cart";
import { useData } from "../_lib/store";

export default function Header() {
  const role = useData()?.role;
  const units = useCart()?.reduce((sum, l) => sum + l.qty, 0) ?? 0;
  return (
    <header style={{ background: "linear-gradient(-180deg, #f53d2d, #ff6633)" }} className="text-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-4">
        <Link href="/jastip" className="text-2xl font-semibold tracking-tight">
          titip<span style={{ color: "#ffe97a" }}>.in</span>
        </Link>
        {role && (
          <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <Link href={role === "traveller" ? "/jastip/trips" : "/jastip/shop"} className="hover:opacity-80">
              {role === "traveller" ? "My trips" : "Browse trips"}
            </Link>
            {role === "customer" && (
              <>
                <Link href="/jastip/cart" className="hover:opacity-80">
                  Cart{units > 0 && ` (${units})`}
                </Link>
                <Link href="/jastip/orders" className="hover:opacity-80">
                  My orders
                </Link>
              </>
            )}
            <Link href="/jastip" className="rounded-full border border-white/60 px-3 py-1 hover:bg-white/10">
              {role === "traveller" ? "Traveller" : "Customer"} · switch
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
