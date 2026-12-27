import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import type messages from "../../messages/en.json";

export const maxBytes = 10 * 1024 * 1024;
export type FileError = keyof (typeof messages)["files"];
export type Prepared = { body: Buffer; type: string; name: string };

/** Looks at the bytes, not the name. Images are redrawn as WebP, which drops location data and anything hidden inside. */
export async function prepare(input: Buffer, allowPdf: boolean): Promise<Prepared | { error: FileError }> {
  if (input.length > maxBytes) return { error: "size" };
  if (input.subarray(0, 5).toString("latin1") === "%PDF-") {
    return allowPdf ? { body: input, type: "application/pdf", name: `${randomUUID()}.pdf` } : { error: "type" };
  }
  const isImage = input.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) || input.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    || (input.subarray(0, 4).toString("latin1") === "RIFF" && input.subarray(8, 12).toString("latin1") === "WEBP");
  if (!isImage) return { error: allowPdf ? "typeDocument" : "type" };
  try {
    const body = await sharp(input, { limitInputPixels: 80_000_000 }).rotate().resize(2000, 2000, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
    return { body, type: "image/webp", name: `${randomUUID()}.webp` };
  } catch {
    return { error: "broken" };
  }
}
