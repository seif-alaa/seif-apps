import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/*/admin", "/*/account", "/*/saved", "/*/messages", "/*/notifications", "/*/supplier/messages"] }, sitemap: `${siteUrl()}/sitemap.xml` };
}
