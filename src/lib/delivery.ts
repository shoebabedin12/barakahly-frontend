/** Promised delivery window per zone. Zone charges come from the API; these times are ours to keep honest. */
export function deliveryTime(zoneName: string): string {
  return /outside|baire|out of/i.test(zoneName) ? "2–4 days" : "1–2 days";
}
