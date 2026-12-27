import type { Metadata } from "next";
import Header from "./_components/Header";
import "./jastip.css";

export const metadata: Metadata = {
  title: "titip.in",
  description: "Shop abroad through a traveller you trust",
};

export default function JastipLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="jastip">
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
