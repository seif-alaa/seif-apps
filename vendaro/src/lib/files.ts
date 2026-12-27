import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import type messages from "../../messages/en.json";

export const maxBytes = 10 * 1024 * 1024;
export type FileError = keyof (typeof messages)["files"];
export const photoWidths = [480, 960] as const;
/** The file, and for photos the smaller copies stored next to it. */
export type Prepared = { files: { name: string; body: Buffer }[]; type: string };
export const smallCopy = (path: string, width: number) => path.replace(/\.webp$/, `-${width}.webp`);
/** A file name people may see: no path, no line breaks, not endless. Images were redrawn, so they end in .webp. */
export function shownName(name: string, type: string) {
  const clean = name.replace(/^.*[\\/]/, "").replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\.[a-z0-9]{1,5}$/i, "").trim().slice(0, 120) || "file";
  return `${clean}.${type === "application/pdf" ? "pdf" : "webp"}`;
}
/** Every stored object that belongs to one file. */
export const allCopies = (path: string) => (path.endsWith(".webp") ? [path, ...photoWidths.map((w) => smallCopy(path, w))] : [path]);

/** Looks at the bytes, not the name. Images are redrawn as WebP, which drops location data and anything hidden inside. */
export async function prepare(input: Buffer, allowPdf: boolean): Promise<Prepared | { error: FileError }> {
  if (input.length > maxBytes) return { error: "size" };
  if (input.subarray(0, 5).toString("latin1") === "%PDF-") {
    return allowPdf ? { files: [{ name: `${randomUUID()}.pdf`, body: input }], type: "application/pdf" } : { error: "type" };
  }
  const isImage = input.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) || input.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    || (input.subarray(0, 4).toString("latin1") === "RIFF" && input.subarray(8, 12).toString("latin1") === "WEBP");
  if (!isImage) return { error: allowPdf ? "typeDocument" : "type" };
  try {
    const body = await sharp(input, { limitInputPixels: 80_000_000 }).rotate().resize(2000, 2000, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    const name = `${randomUUID()}.webp`;
    const small = allowPdf ? [] : await Promise.all(photoWidths.map(async (width) => ({ name: smallCopy(name, width), body: await sharp(body).resize(width, null, { withoutEnlargement: true }).webp({ quality: 76 }).toBuffer() })));
    return { files: [{ name, body }, ...small], type: "image/webp" };
  } catch {
    return { error: "broken" };
  }
}
