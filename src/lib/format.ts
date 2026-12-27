export const apiUrl = import.meta.env.VITE_API_URL as string;
export const storeUrl = import.meta.env.VITE_STORE_URL as string;

export const rupees = (amount: number) =>
  `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 })}`;
const zone = "Asia/Kolkata";
export const day = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: zone });
export const dayTime = (value: string) =>
  new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: zone });
export function ago(value: string) {
  const minutes = Math.floor((Date.now() - Date.parse(value)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  return day(value);
}
/** Pictures that belong to the shop's own website have no domain in their address. */
export const picture = (src: string | null) => (src?.startsWith("/") ? storeUrl + src : (src ?? undefined));
export const plural = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString("en-IN")} ${count === 1 ? one : many}`;

type Problem = { error?: { message?: string; details?: unknown } };
/** The sentence to show when a request fails. */
export function problemOf(error: unknown): string {
  const { status, data } = (error ?? {}) as { status?: unknown; data?: Problem };
  if (status === "FETCH_ERROR") return "The server cannot be reached. Please check your connection.";
  const details = data?.error?.details;
  if (Array.isArray(details) && details[0]?.field)
    return details.slice(0, 3).map(({ field, message }) => `${fieldName(field)}: ${message}`).join(" · ");
  return data?.error?.message ?? "Something went wrong. Please try again.";
}
const fieldName = (field: string) => {
  const parts = field.split(".");
  const text = parts.at(-1)!.replace(/([A-Z])/g, " $1").toLowerCase();
  const index = parts.find((part) => /^\d+$/.test(part));
  return (index ? `row ${Number(index) + 1}, ${text}` : text).replace(/^./, (letter) => letter.toUpperCase());
};

/** The pack sizes of each product together, in the order of the list. */
export function byProduct<Row extends { productId: string }>(rows: Row[]) {
  const products = new Map<string, Row[]>();
  for (const row of rows) products.set(row.productId, [...(products.get(row.productId) ?? []), row]);
  return [...products.values()];
}
