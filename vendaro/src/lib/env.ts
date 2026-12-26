// NEXT_PUBLIC_ values must be written out in full so the build can replace them.
function required(name: string, value: string | undefined) {
  if (!value) throw new Error(`Missing ${name}. Run "npm run setup" or see .env.example.`);
  return value;
}
export const supabaseUrl = () => required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
export const supabaseKey = () => required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
export const siteUrl = () => required("SITE_URL", process.env.SITE_URL);
/** Scripts in the page cannot read the session. Set SITE_URL to https in production and it is HTTPS-only too. */
export const sessionCookie = () => ({ httpOnly: true, sameSite: "lax", secure: siteUrl().startsWith("https:") }) as const;
