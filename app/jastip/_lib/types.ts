export type Role = "traveller" | "customer";

export interface Trip {
  id: string;
  fromCity: string; // where the traveller is coming from, i.e. where items are bought
  fromCountry: string;
  toCity: string; // where the traveller returns to
  returnDate: string; // yyyy-mm-dd
  orderDeadline: string; // yyyy-mm-dd, orders accepted through the end of this day
  kgLimit: number;
  createdAt: number;
}

export interface Item {
  id: string;
  tripId: string;
  name: string;
  photo: string; // data URL, "" when there is none
  price: number; // IDR
  fee: number; // jastip fee, IDR
  weightGrams: number;
  sizes: string[]; // empty when the item has no sizes
  maxQty: number;
  hidden: boolean;
}

export interface Data {
  role: Role | null;
  trips: Trip[];
  items: Item[];
}
