export const rupiah = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

export const comingFrom = (trip: { fromCity: string; fromCountry: string }) =>
  [trip.fromCity, trip.fromCountry].filter(Boolean).join(", ");

export const formatDate = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** Today as yyyy-mm-dd in the user's own time zone. */
export const today = () => new Date().toLocaleDateString("en-CA");

export const isOpen = (orderDeadline: string) => orderDeadline >= today();
