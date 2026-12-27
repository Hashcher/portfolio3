export type Status = "paid" | "purchasing" | "in_transit" | "arrived" | "shipped" | "received" | "cancelled";
export type LineState = "pending" | "bought" | "soldOut";
export type PaymentMethod = "bank" | "qris" | "ewallet";

export interface Delivery {
  name: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
}

export interface Totals {
  goods: number;
  fee: number;
  duty: number;
  delivery: number;
  service?: number; // missing on orders placed before the service fee
  total: number;
  weightGrams: number;
  dutyRate: number;
  serviceRate?: number;
}

export interface OrderLine {
  itemId: string;
  name: string;
  size: string;
  qty: number;
  price: number;
  fee: number;
  weightGrams: number;
  state: LineState;
  receiptId?: string;
}

export interface Order {
  id: string;
  tripId: string;
  route: string; // "Tokyo, Japan → Jakarta", as it was when ordered
  delivery: Delivery;
  payment: PaymentMethod;
  lines: OrderLine[];
  totals: Totals;
  status: Status;
  history: { status: Status; at: number }[];
}
