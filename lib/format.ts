/** Presentation helpers. Formatting only — no business logic lives here. */

// The booking reference format lives in lib/reference.ts, which owns both
// directions of the conversion. Re-exported so call sites have one import.
export { formatReference, normalizeReference } from "./reference";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const moneyPrecise = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

/** `9500` → `"$95"`. Prices are whole dollars, so hide the cents. */
export function formatPrice(cents: number): string {
  return cents % 100 === 0 ? money.format(cents / 100) : moneyPrecise.format(cents / 100);
}

/** `12345678` → `"$123,457"`. For analytics totals, where cents are noise. */
export function formatMoneyCompact(cents: number): string {
  return money.format(Math.round(cents / 100));
}

/** `90` → `"1 hr 30 min"`. */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const hoursLabel = `${hours} hr`;
  return rest === 0 ? hoursLabel : `${hoursLabel} ${rest} min`;
}

/** `90` → `"1h 30m"`. The compact form, for dense table cells. */
export function formatDurationShort(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function initials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

export function fullName(person: { firstName: string; lastName: string }): string {
  return `${person.firstName} ${person.lastName}`;
}

/** `"+12125550147"` → `"(904) 304-6171"`, leaving anything unexpected alone. */
export function formatPhone(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  const local = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (local.length !== 10) return phone;
  return `(${local.slice(0, 3)}) ${local.slice(3, 6)}-${local.slice(6)}`;
}

export function pluralise(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
