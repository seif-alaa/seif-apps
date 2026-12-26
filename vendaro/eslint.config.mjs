import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/", "brand/", "next-env.d.ts", "src/lib/database.types.ts"] },
  ...next,
  ...ts,
  // Playwright fixtures call a function named "use". It is not a React hook.
  { files: ["tests/**"], rules: { "react-hooks/rules-of-hooks": "off" } },
  {
    files: ["src/**/*.tsx"],
    // All visible words live in messages/. This keeps them there.
    rules: { "react/jsx-no-literals": ["error", { noStrings: false, allowedStrings: ["©", "/", ":"], noAttributeStrings: false }] },
  },
];
export default config;
