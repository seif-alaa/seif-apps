import { describe, expect, it } from "vitest";
import { safePath } from "@/lib/safe-path";
import { detailsSchema, signUpSchema, typed } from "@/lib/validation";

describe("safePath", () => {
  it.each(["https://evil.test", "//evil.test", "/\\evil.test", "/\t/evil.test", "javascript:alert(1)", "/a/..//evil.test", "", undefined, ["/a"]])("refuses %j", (v) => expect(safePath(v, "/home")).toBe("/home"));
  it("keeps a path in the site", () => expect(safePath("/account?tab=a#x", "/")).toBe("/account?tab=a"));
});
describe("validation", () => {
  const good = { name: "Ali", email: "ali@company.com", password: "long enough 1", terms: "on" };
  it("accepts a good sign-up", () => expect(signUpSchema.safeParse(good).success).toBe(true));
  it.each([{ name: "  " }, { email: "ali@" }, { password: "short" }, { password: "ك".repeat(40) }, { terms: undefined }])("refuses %j", (bad) => expect(signUpSchema.safeParse({ ...good, ...bad }).success).toBe(false));
  it("empty optional fields are stored as empty", () => expect(detailsSchema.parse({ name: "Ali", company: " ", phone: "", locale: "ar" })).toEqual({ name: "Ali", company: null, phone: null, locale: "ar" }));
  it("a password is never sent back", () => { const f = new FormData(); f.set("email", "a@b.co"); f.set("password", "secret"); expect(typed(f, "email")).toEqual({ email: "a@b.co" }); });
});
