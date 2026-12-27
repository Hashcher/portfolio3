"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { today } from "../../_lib/format";
import { cityError } from "../../_lib/limits";
import { newId, saveTrip, useData } from "../../_lib/store";

const EMPTY_FORM = {
  fromCountry: "",
  fromCity: "",
  toCity: "",
  returnDate: "",
  orderDeadline: "",
  kgLimit: "",
};

type Form = typeof EMPTY_FORM;
type Key = keyof Form;
type Errors = Partial<Record<Key, string>>;

// Dates are yyyy-mm-dd, so string comparison is date comparison.
function validate(f: Form): Errors {
  const errors: Errors = {};
  if (!f.fromCountry.trim()) errors.fromCountry = "Enter the country you are coming from.";
  if (!f.fromCity.trim()) errors.fromCity = "Enter the city you are coming from.";
  if (!f.toCity.trim()) errors.toCity = "Enter the city you are returning to.";

  if (!f.returnDate) errors.returnDate = "Choose a return date.";
  else if (f.returnDate < today()) errors.returnDate = "Return date cannot be in the past.";

  if (!f.orderDeadline) errors.orderDeadline = "Choose an order deadline.";
  else if (f.orderDeadline < today()) errors.orderDeadline = "Order deadline cannot be in the past.";
  else if (f.returnDate && f.orderDeadline > f.returnDate)
    errors.orderDeadline = "Order deadline cannot be after the return date.";

  for (const key of ["fromCountry", "fromCity", "toCity"] as const) {
    const tooLong = cityError(f[key]);
    if (tooLong) errors[key] = tooLong;
  }

  const kg = Number(f.kgLimit);
  if (!f.kgLimit.trim()) errors.kgLimit = "Enter your weight limit.";
  else if (!Number.isFinite(kg) || kg <= 0) errors.kgLimit = "Weight limit must be more than 0 kg.";
  return errors;
}

export default function NewTripPage() {
  const data = useData();
  const router = useRouter();
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [errors, setErrors] = useState<Errors>({});
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  if (!data) return <p className="py-16 text-center text-sm text-gray-500">Loading…</p>;

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaveError("");
    const found = validate(form);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      e.currentTarget.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
      return;
    }

    const id = newId();
    try {
      saveTrip({
        id,
        fromCountry: form.fromCountry.trim(),
        fromCity: form.fromCity.trim(),
        toCity: form.toCity.trim(),
        returnDate: form.returnDate,
        orderDeadline: form.orderDeadline,
        kgLimit: Number(form.kgLimit),
        createdAt: Date.now(),
      });
    } catch {
      setSaveError("Could not save the trip. Your browser storage may be full or blocked.");
      return;
    }
    setSaving(true);
    router.push(`/jastip/trips/${id}`);
  }

  const field = (name: Key, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="field">
      {label}
      <input
        {...props}
        name={name}
        className="input"
        value={form[name]}
        onChange={(e) => {
          setForm({ ...form, [name]: e.target.value });
          setErrors({ ...errors, [name]: undefined });
        }}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={errors[name] ? `${name}-error` : undefined}
      />
      {errors[name] && (
        <span id={`${name}-error`} className="error">
          {errors[name]}
        </span>
      )}
    </label>
  );

  return (
    <div className="mx-auto max-w-xl">
      <Link href="/jastip/trips" className="text-sm" style={{ color: "var(--brand)" }}>
        ← My trips
      </Link>
      <h1 className="mt-2 mb-4 text-xl font-medium">New trip</h1>
      <form onSubmit={submit} noValidate className="card flex flex-col gap-4 p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          {field("fromCountry", "Coming from (country)", { placeholder: "e.g. Japan", autoComplete: "off" })}
          {field("fromCity", "Coming from (city)", { placeholder: "e.g. Tokyo", autoComplete: "off" })}
          {field("toCity", "Returning to (city)", { placeholder: "e.g. Jakarta", autoComplete: "off" })}
          {field("returnDate", "Return date", { type: "date", min: today() })}
          {field("orderDeadline", "Order deadline", {
            type: "date",
            min: today(),
            max: form.returnDate || undefined,
          })}
          {field("kgLimit", "Weight limit (kg)", {
            type: "number",
            inputMode: "decimal",
            min: 0,
            step: "any",
            placeholder: "e.g. 20",
          })}
        </div>
        {saveError && (
          <p role="alert" className="error">
            {saveError}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Link href="/jastip/trips" className="btn-outline">
            Cancel
          </Link>
          <button type="submit" className="btn" disabled={saving}>
            {saving ? "Creating…" : "Create trip"}
          </button>
        </div>
      </form>
    </div>
  );
}
