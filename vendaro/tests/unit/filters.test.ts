import { describe, expect, it } from "vitest";
import { activeGroups, readFilters, toQuery } from "@/lib/filters";
import { priceText, rangeText } from "@/lib/format";
import { productSchema } from "@/lib/validation";

describe("filters in the address", () => {
  it("survive a round trip", () => {
    const query = { q: "cap", category: "caps", moqFrom: "50", moqTo: "500", made: "own_factory", lead: "30", currency: "USD", priceFrom: "2.5", priceTo: "4", city: "cairo,giza", sort: "moq" };
    expect(toQuery(readFilters(query))).toEqual(query);
    expect(activeGroups(readFilters(query))).toEqual(["category", "moq", "made", "lead", "price", "city"]);
    expect(toQuery(readFilters(query), "moq")).not.toHaveProperty("moqTo");
    expect(toQuery(readFilters(query), "all")).toEqual({ q: "cap", sort: "moq" });
  });
  it("read Arabic digits and plain form fields", () => {
    expect(readFilters({ moqTo: "١٬٢٠٠", priceTo: "٤٫٥", city: ["cairo", "giza"] })).toMatchObject({ moqTo: 1200, priceTo: 4.5, city: ["cairo", "giza"] });
  });
  it("ignore nonsense", () => {
    const f = readFilters({ category: "<b>", moqTo: "-4", lead: "9", made: "anything", currency: "x", sort: "evil", page: "-2", city: "%", priceFrom: "1e99" });
    expect(toQuery(f)).toEqual({});
    expect(f).toMatchObject({ page: 1, sort: "best", currency: "EGP" });
  });
});
it("prices and ranges read as designed", () => {
  expect(priceText(4.2, 5.1, "USD")).toBe("$4.20–5.10");
  expect(priceText(90, 120, "EGP").replace("\u00a0", " ")).toBe("EGP 90–120");
  expect(priceText(90, null, "USD")).toBe("$90");
  expect(rangeText(100, 1200)).toBe("100–1,200");
  expect(rangeText(100, 100)).toBe("100");
});
describe("a product", () => {
  const base = { nameEn: "Cap", nameAr: "", descriptionEn: "", descriptionAr: "", category: "8b1c0c52-6d7e-4a55-9a8e-1f0f3c9f2d10", moq: "", unit: "piece", priceMin: "", priceMax: "", currency: "EGP", leadMin: "", leadMax: "" };
  const wrong = (over: object) => productSchema.safeParse({ ...base, ...over }).error?.issues.map((i) => i.path[0]);
  it("can be saved unfinished, in one language", () => {
    expect(productSchema.parse(base)).toMatchObject({ nameEn: "Cap", nameAr: null, moq: null, priceMin: null });
    expect(productSchema.parse({ ...base, nameEn: "", nameAr: "كاب", moq: "١٢٠", priceMin: "٤٫٥٠" })).toMatchObject({ nameAr: "كاب", moq: 120, priceMin: 4.5 });
  });
  it("names the field that is wrong", () => {
    expect(wrong({ nameEn: " " })).toEqual(["nameEn"]);
    expect(wrong({ priceMin: "9", priceMax: "3" })).toEqual(["priceMax"]);
    expect(wrong({ priceMax: "3" })).toEqual(["priceMin"]);
    expect(wrong({ priceMin: "4.555" })).toEqual(["priceMin"]);
    expect(wrong({ leadMin: "9", leadMax: "3" })).toEqual(["leadMax"]);
  });
});
