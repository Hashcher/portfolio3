import { rupiah } from "../../_lib/format";
import type { Item } from "../../_lib/types";

export default function ItemCard({
  item,
  onEdit,
  onToggleHidden,
}: {
  item: Item;
  onEdit: () => void;
  onToggleHidden: () => void;
}) {
  return (
    <li className="card flex flex-col overflow-hidden">
      <div className="relative aspect-square bg-gray-100">
        {item.photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- local data URL
          <img
            src={item.photo}
            alt={item.name}
            className={`h-full w-full object-cover ${item.hidden ? "opacity-40 grayscale" : ""}`}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-gray-400">
            No photo
          </div>
        )}
        {item.hidden && (
          <span className="absolute left-0 top-2 bg-gray-800 px-2 py-0.5 text-xs text-white">
            Hidden from customers
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 p-2">
        <p className="line-clamp-2 break-words text-sm leading-snug">{item.name}</p>
        <p className="price text-base">{rupiah(item.price)}</p>
        <p>
          <span className="badge">+ {rupiah(item.fee)} fee</span>
        </p>
        <p className="text-xs text-gray-500">
          {item.weightGrams.toLocaleString("id-ID")} g · max {item.maxQty}
        </p>
        {item.sizes.length > 0 && (
          <p className="break-words text-xs text-gray-500">Sizes: {item.sizes.join(", ")}</p>
        )}
      </div>

      <div className="grid grid-cols-2 border-t border-gray-200 text-sm">
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${item.name}`}
          className="cursor-pointer py-2 hover:bg-gray-50"
        >
          Edit
        </button>
        <button
          type="button"
          onClick={onToggleHidden}
          aria-label={`${item.hidden ? "Unhide" : "Hide"} ${item.name}`}
          className="cursor-pointer border-l border-gray-200 py-2 hover:bg-gray-50"
          style={{ color: "var(--brand)" }}
        >
          {item.hidden ? "Unhide" : "Hide"}
        </button>
      </div>
    </li>
  );
}
