// What a traveller may enter (SPEC L1-L2). Keeps share links small enough to open.
export const LIMITS = { itemName: 100, city: 80, sizes: 20, sizeLabel: 20, itemsPerTrip: 200 };

export interface ItemInput {
  name: string;
  price: string;
  fee: string;
  weight: string;
  sizes: string; // comma separated
  maxQty: string;
}

export const parseSizes = (text: string) => [...new Set(text.split(",").map((s) => s.trim()).filter(Boolean))];

export function validateItemInput(input: ItemInput): Partial<Record<keyof ItemInput, string>> {
  const errors: Partial<Record<keyof ItemInput, string>> = {};
  const price = Number(input.price);
  const fee = Number(input.fee);
  const weight = Number(input.weight);
  const maxQty = Number(input.maxQty);
  const name = input.name.trim();
  const sizes = parseSizes(input.sizes);

  if (!name) errors.name = "Enter a name.";
  else if (name.length > LIMITS.itemName) errors.name = `Use ${LIMITS.itemName} characters or fewer.`;
  if (!(Number.isInteger(price) && price > 0)) errors.price = "Price must be a whole amount above 0.";
  if (!(input.fee.trim() && Number.isInteger(fee) && fee >= 0)) errors.fee = "Fee must be a whole amount, 0 or more.";
  if (!(Number.isFinite(weight) && weight > 0)) errors.weight = "Weight must be more than 0.";
  if (!(Number.isInteger(maxQty) && maxQty >= 1)) errors.maxQty = "Use a whole number, 1 or more.";
  if (sizes.length > LIMITS.sizes || sizes.some((s) => s.length > LIMITS.sizeLabel)) {
    errors.sizes = `Up to ${LIMITS.sizes} sizes of ${LIMITS.sizeLabel} characters each.`;
  }
  return errors;
}

/** existing counts every item of the trip, hidden ones included. */
export const canAddItem = (existing: number) => existing < LIMITS.itemsPerTrip;

export const cityError = (value: string) =>
  value.trim().length > LIMITS.city ? `Use ${LIMITS.city} characters or fewer.` : undefined;
