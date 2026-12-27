import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import brand from "@brand/brand.json";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";

const flat = (o: object, at = ""): [string, string][] => Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? [[at + k, v]] : flat(v as object, `${at}${k}.`)) as [string, string][]);
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : [join(dir, f.name)]));
const root = join(import.meta.dirname, "../..");
const A = new Map(flat(ar)), E = new Map(flat(en));

describe("texts", () => {
  it("exist in both languages", () => expect([...A.keys()].sort()).toEqual([...E.keys()].sort()));
  it("use the same variables and tags", () => {
    const parts = (s = "") => (s.match(/\{\w+\}|<\/?\w+>|\[brand\]/g) ?? []).sort();
    for (const [k, v] of E) expect(parts(A.get(k)), k).toEqual(parts(v));
  });
  it("are really translated", () => {
    const same = [...E].filter(([k, v]) => A.get(k) === v).map(([k]) => k);
    expect(same).toEqual(["meta.title", "meta.template", "auth.emailPlaceholder"]);
  });
  it("use Western digits and never say MOQ in Arabic", () => { for (const v of A.values()) expect(v).not.toMatch(/[٠-٩]|MOQ/); });
});

it("the browser receives every group of texts that client components use", () => {
  const sent = /messages=\{\{([^}]*)\}\}/.exec(readFileSync(join(root, "src/app/[locale]/layout.tsx"), "utf8"))![1]!.split(",").map((x) => x.trim());
  const used = files(join(root, "src")).filter((f) => f.endsWith(".tsx")).map((f) => readFileSync(f, "utf8")).filter((s) => s.startsWith('"use client"'))
    .flatMap((s) => [...s.matchAll(/useTranslations\("(\w+)"\)/g)].map((m) => m[1]!));
  expect(used.length).toBeGreaterThan(3);
  for (const name of used) expect(sent, name).toContain(name);
});

describe("brand rules", () => {
  const code = [...files(join(root, "src")), ...files(join(root, "messages"))];
  it("the name is typed nowhere", () => { for (const f of code) { const s = readFileSync(f, "utf8"); expect(s.includes(brand.name) || s.includes(brand.nameAr), f).toBe(false); } });
  it("our CSS uses tokens and logical properties", () => expect(readFileSync(join(root, "src/app/app.css"), "utf8")).not.toMatch(/#[0-9a-f]{3,8}\b|\b(left|right)\b/i));
  it("components hold no colours", () => { for (const f of code.filter((x) => x.endsWith(".tsx"))) expect(readFileSync(f, "utf8"), f).not.toMatch(/["' ]#[0-9a-f]{6}\b/i); });
});
