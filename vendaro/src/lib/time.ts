/** All interview times and dates are shown in this zone. */
export const zone = "Africa/Cairo";
/** Today in that zone, moved by some days, as 2027-01-31. */
export function isoDay(offset = 0) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date());
  return new Date(Date.parse(today) + offset * 86_400_000).toISOString().slice(0, 10);
}
export const isPast = (value: string) => new Date(value).getTime() <= Date.now();
export const dayOf = (value: string) => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date(value));
export const timeOf = (value: string) => new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit" }).format(new Date(value));
export const weekdayOf = (value: string, locale: string) => new Intl.DateTimeFormat(locale, { timeZone: zone, weekday: "long" }).format(new Date(value));
