import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { basePolicy } from "./src/lib/content-policy";

const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        // Keeps one-time links out of the Referer header.
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        // Browsers ignore this over plain http, so it only works on the real site.
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      ],
    }, {
      source: "/api/:path*", // pages get theirs in src/proxy.ts
      headers: [{ key: "Content-Security-Policy", value: basePolicy }],
    }];
  },
};
export default createNextIntlPlugin("./src/i18n/request.ts")(config);
