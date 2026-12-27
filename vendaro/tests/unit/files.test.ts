import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { prepare } from "@/lib/files";
import { companySchema, productionSchema } from "@/lib/validation";

const image = (w = 60, h = 40) => sharp({ create: { width: w, height: h, channels: 3, background: "white" } });
describe("uploaded files", () => {
  it("images become WebP without location data", async () => {
    const input = await image().withExif({ IFD0: { Artist: "SECRETPLACE" }, IFD3: { GPSLatitudeRef: "N" } }).jpeg().toBuffer();
    expect(input.includes("SECRETPLACE")).toBe(true);
    const out = await prepare(input, false);
    if ("error" in out) throw new Error(out.error);
    expect(out.type).toBe("image/webp");
    expect(out.files.length).toBe(3);
    for (const f of out.files) expect(f.body.includes("SECRETPLACE")).toBe(false);
    expect((await sharp(out.files[0]!.body).metadata()).exif).toBeUndefined();
  });
  it("very large images shrink", async () => {
    const out = await prepare(await image(3000, 1500).png().toBuffer(), false);
    if ("error" in out) throw new Error(out.error);
    expect(await Promise.all(out.files.map(async (f) => (await sharp(f.body).metadata()).width))).toEqual([2000, 480, 960]);
  });
  it("PDFs only where documents are asked for", async () => {
    expect(await prepare(Buffer.from("%PDF-1.7"), false)).toEqual({ error: "type" });
    expect(await prepare(Buffer.from("%PDF-1.7"), true)).toMatchObject({ type: "application/pdf" });
  });
  it("refuses by content, not by name", async () => {
    expect(await prepare(Buffer.from("<svg onload=alert(1)>"), true)).toEqual({ error: "typeDocument" });
    expect(await prepare(Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]), false)).toEqual({ error: "broken" });
    expect(await prepare(Buffer.alloc(10 * 1024 * 1024 + 1), true)).toEqual({ error: "size" });
  });
});
describe("application answers", () => {
  const base = { categories: [], unit: "piece" };
  it("reads Arabic digits and thousands marks", () => {
    expect(productionSchema.parse({ ...base, moqMin: "١٬٢٠٠", moqMax: "5,000", leadMin: "", capacity: " 90 000 " })).toMatchObject({ moqMin: 1200, moqMax: 5000, leadMin: null, capacity: 90000 });
    expect(companySchema.parse({ nameEn: "A", nameAr: "", contactPhone: "٠١٠٠ ٠٠٠ ٠٠٠٠" }).contactPhone).toBe("0100 000 0000");
  });
  it("refuses halves, negatives and backwards ranges", () => {
    for (const moqMin of ["1.5", "-3", "0", "many"]) expect(productionSchema.safeParse({ ...base, moqMin }).success).toBe(false);
    expect(productionSchema.safeParse({ ...base, leadMin: "9", leadMax: "3" }).success).toBe(false);
  });
  it("needs a name in one language only", () => {
    expect(companySchema.safeParse({ nameEn: "", nameAr: "مصنع" }).success).toBe(true);
    expect(companySchema.safeParse({ nameEn: " ", nameAr: "" }).success).toBe(false);
  });
});
