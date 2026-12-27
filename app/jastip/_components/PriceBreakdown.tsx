import { rupiah } from "../_lib/format";
import type { Totals } from "../_lib/orderTypes";

export default function PriceBreakdown({ totals }: { totals: Totals }) {
  const rows = [
    ["Items", totals.goods],
    ["Jastip fee", totals.fee],
    [`Estimated duty (${Math.round(totals.dutyRate * 100)}% of items)`, totals.duty],
    [`Delivery (${totals.weightGrams.toLocaleString("id-ID")} g)`, totals.delivery],
    ...(totals.service === undefined
      ? []
      : [[`Service fee (${Math.round((totals.serviceRate ?? 0) * 100)}% of items and jastip fee)`, totals.service] as const]),
  ] as const;
  return (
    <dl className="flex flex-col gap-1 text-sm">
      {rows.map(([label, amount]) => (
        <div key={label} className="flex justify-between gap-3">
          <dt style={{ color: "var(--muted)" }}>{label}</dt>
          <dd className="tabular-nums">{rupiah(amount)}</dd>
        </div>
      ))}
      <div className="mt-1 flex justify-between gap-3 border-t border-(--line) pt-2 text-base font-medium">
        <dt>Total</dt>
        <dd className="price tabular-nums">{rupiah(totals.total)}</dd>
      </div>
    </dl>
  );
}
