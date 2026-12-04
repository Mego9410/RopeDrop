import "server-only";
import { put } from "@vercel/blob";

const MAX = 10 * 1024 * 1024;
const OK = /^(image\/(jpeg|png|webp|heic|heif|gif)|application\/pdf)$/;

/** Store an uploaded file in Vercel Blob and return its URL. Returns null when no file was chosen. */
export async function uploadFile(file: FormDataEntryValue | null, folder: string): Promise<string | null> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  if (file.size > MAX) throw new Error("Files must be 10 MB or smaller");
  if (!OK.test(file.type)) throw new Error("Upload a photo or a PDF");
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    if (process.env.NODE_ENV === "production") throw new Error("File storage is not configured (BLOB_READ_WRITE_TOKEN)");
    // Local development: inline small files as data URLs so the flow can be tried without Blob.
    const buf = Buffer.from(await file.arrayBuffer());
    return `data:${file.type};base64,${buf.toString("base64")}`;
  }
  const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80) || "file";
  const blob = await put(`${folder}/${safe}`, file, { access: "public", addRandomSuffix: true, contentType: file.type });
  return blob.url;
}
