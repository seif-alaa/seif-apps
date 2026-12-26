/** Only a path inside this site is allowed after sign-in. Anything else becomes the fallback. */
export function safePath(value: unknown, fallback: string): string {
  if (typeof value !== "string" || !/^\/(?![/\\])/.test(value) || /[\\\u0000-\u001f]/.test(value)) return fallback;
  const url = new URL(value, "http://site.invalid");
  if (url.origin !== "http://site.invalid" || url.pathname.startsWith("//")) return fallback;
  return url.pathname + url.search;
}
