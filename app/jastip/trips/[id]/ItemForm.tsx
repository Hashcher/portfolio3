"use client";

import { useEffect, useRef, useState } from "react";
import { newId, saveItem } from "../../_lib/store";
import type { Item } from "../../_lib/types";
import { compressPhoto } from "./photo";

type Field = "name" | "price" | "fee" | "weight" | "maxQty";
type Errors = Partial<Record<Field, string>>;

export default function ItemForm({
  tripId,
  item,
  onDone,
}: {
  tripId: string;
  item?: Item; // set when editing
  onDone: () => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [photo, setPhoto] = useState(item?.photo ?? "");
  const [price, setPrice] = useState(item ? String(item.price) : "");
  const [fee, setFee] = useState(item ? String(item.fee) : "");
  const [weight, setWeight] = useState(item ? String(item.weightGrams) : "");
  const [sizes, setSizes] = useState(item?.sizes.join(", ") ?? "");
  const [maxQty, setMaxQty] = useState(item ? String(item.maxQty) : "1");
  const [errors, setErrors] = useState<Errors>({});
  const [photoError, setPhotoError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [processing, setProcessing] = useState(false);
  const latestPick = useRef(0);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  async function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    input.value = ""; // allow picking the same file again
    if (!file) return;
    const pick = ++latestPick.current;
    setPhotoError("");
    setProcessing(true);
    try {
      const data = await compressPhoto(file);
      if (pick === latestPick.current) setPhoto(data);
    } catch {
      if (pick === latestPick.current) {
        setPhotoError("Could not read that image. Try a JPG or PNG file.");
      }
    } finally {
      if (pick === latestPick.current) setProcessing(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (processing) return;
    const priceN = Number(price);
    const feeN = Number(fee);
    const weightN = Number(weight);
    const maxN = Number(maxQty);

    const next: Errors = {};
    if (!name.trim()) next.name = "Enter a name.";
    if (!(Number.isFinite(priceN) && priceN > 0)) next.price = "Price must be more than 0.";
    if (!(fee.trim() && Number.isFinite(feeN) && feeN >= 0)) next.fee = "Fee must be 0 or more.";
    if (!(Number.isFinite(weightN) && weightN > 0)) next.weight = "Weight must be more than 0.";
    if (!(Number.isInteger(maxN) && maxN >= 1)) next.maxQty = "Use a whole number, 1 or more.";
    setErrors(next);
    setSaveError("");
    if (Object.keys(next).length) return;

    try {
      saveItem({
        id: item?.id ?? newId(),
        tripId,
        name: name.trim(),
        photo,
        price: priceN,
        fee: feeN,
        weightGrams: weightN,
        sizes: [...new Set(sizes.split(",").map((s) => s.trim()).filter(Boolean))],
        maxQty: maxN,
        hidden: item?.hidden ?? false,
      });
    } catch {
      setSaveError(
        "Could not save: your browser's storage is full. Your entries are still here. Remove or replace this photo, or use a smaller one, then try again.",
      );
      return;
    }
    onDone();
  }

  const numberField = (
    field: Field,
    label: string,
    value: string,
    set: (v: string) => void,
    mode: "numeric" | "decimal" = "numeric",
  ) => (
    <label className="field">
      {label}
      <input
        className="input"
        type="number"
        inputMode={mode}
        step="any"
        value={value}
        onChange={(e) => set(e.target.value)}
        aria-invalid={!!errors[field]}
      />
      {errors[field] && <span className="error">{errors[field]}</span>}
    </label>
  );

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="card space-y-3 p-4">
      <h3 className="text-base font-semibold">{item ? "Edit item" : "Add an item"}</h3>

      <div className="flex items-center gap-3">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded border border-dashed border-gray-300 bg-gray-50 text-xs text-gray-400">
          {processing ? (
            "Processing…"
          ) : photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- local data URL
            <img src={photo} alt="Selected item photo" className="h-full w-full object-cover" />
          ) : (
            "No photo"
          )}
        </div>
        <div className="field min-w-0">
          <label className="field">
            Photo
            <input type="file" accept="image/*" onChange={pickPhoto} className="w-full text-xs" />
          </label>
          {photo && (
            <button
              type="button"
              className="self-start text-xs underline"
              onClick={() => setPhoto("")}
            >
              Remove photo
            </button>
          )}
          {photoError && <span className="error">{photoError}</span>}
        </div>
      </div>

      <label className="field">
        Name
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={!!errors.name}
        />
        {errors.name && <span className="error">{errors.name}</span>}
      </label>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {numberField("price", "Price (Rp)", price, setPrice)}
        {numberField("fee", "Jastip fee (Rp)", fee, setFee)}
        {numberField("weight", "Weight (grams)", weight, setWeight, "decimal")}
        {numberField("maxQty", "Maximum quantity", maxQty, setMaxQty)}
      </div>

      <label className="field">
        Sizes (optional, comma separated)
        <input
          className="input"
          placeholder="S, M, L"
          value={sizes}
          onChange={(e) => setSizes(e.target.value)}
        />
      </label>

      {saveError && (
        <p className="error" role="alert">
          {saveError}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <button type="button" className="btn-outline" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="btn" disabled={processing}>
          {item ? "Save changes" : "Add item"}
        </button>
      </div>
    </form>
  );
}
