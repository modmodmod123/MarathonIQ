import { ActivityFileError, parseActivityFile, type ActivityFile } from "./activity-file";
import { isFit, parseFit } from "./fit";

/** Runs in the browser: files are read on the runner's own device, and only a summary of each run is sent to us. */
export interface ReadResult { runs: ActivityFile[]; problems: string[]; otherFiles: number }
const MAX_FILE = 80_000_000, MAX_ENTRIES = 50_000;

async function inflate(data: Uint8Array, format: "gzip" | "deflate-raw", limit = MAX_FILE) {
  const reader = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream(format)).getReader(), parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) { await reader.cancel(); throw new ActivityFileError("This file is too large to read."); }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}
const bytes = async (b: Blob, from: number, to: number) => new Uint8Array(await b.slice(from, to).arrayBuffer());

/** Reads one entry at a time from the file's own index, so a large account export never has to fit in memory. */
export async function* unzip(zip: Blob): AsyncGenerator<{ name: string; size: number; read: () => Promise<Uint8Array> }> {
  const tail = await bytes(zip, Math.max(0, zip.size - 65_557), zip.size), tv = new DataView(tail.buffer);
  let e = tail.length - 22;
  while (e >= 0 && tv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new ActivityFileError("This ZIP file is damaged or incomplete.");
  const count = tv.getUint16(e + 10, true), size = tv.getUint32(e + 12, true), start = tv.getUint32(e + 16, true);
  if (start === 0xffffffff || count === 0xffff || count > MAX_ENTRIES) throw new ActivityFileError("This ZIP file is too large to read. Unzip it first, then choose the files inside.");
  const index = await bytes(zip, start, start + size), v = new DataView(index.buffer);
  for (let p = 0, n = 0; n < count && p + 46 <= index.length && v.getUint32(p, true) === 0x02014b50; n++) {
    const flags = v.getUint16(p + 8, true), method = v.getUint16(p + 10, true), packed = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true), nameLength = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(index.subarray(p + 46, p + 46 + nameLength));
    p += 46 + nameLength + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (name.endsWith("/")) continue;
    yield { name, size: full, read: async () => {
      if (flags & 1) throw new ActivityFileError("This ZIP file is protected with a password.");
      const h = new DataView((await bytes(zip, at, at + 30)).buffer), from = at + 30 + h.getUint16(26, true) + h.getUint16(28, true), data = await bytes(zip, from, from + packed);
      if (method === 0) return data;
      if (method !== 8) throw new ActivityFileError("This ZIP file uses a format we cannot read.");
      return inflate(data, "deflate-raw", name.toLowerCase().endsWith(".zip") ? 1_000_000_000 : MAX_FILE);
    } };
  }
}
const wanted = /\.(fit|gpx|tcx)(\.gz)?$/i;
export async function readFiles(files: File[], onProgress?: (done: number) => void): Promise<ReadResult> {
  const out: ReadResult = { runs: [], problems: [], otherFiles: 0 }, seen = new Set<string>();
  let done = 0;
  const problem = (name: string, e: unknown) => out.problems.push(`${name.split("/").pop()}: ${e instanceof ActivityFileError ? e.message : "We could not read this file."}`);
  const one = async (name: string, read: () => Promise<Uint8Array>, inZip: boolean) => {
    try {
      let data = await read();
      if (data[0] === 0x1f && data[1] === 0x8b) data = await inflate(data, "gzip");
      const found = isFit(data) ? parseFit(data) : [parseActivityFile(new TextDecoder().decode(data))];
      for (const r of found) if (!seen.has(r.startedAt)) { seen.add(r.startedAt); out.runs.push(r); }
    } catch (e) { if (inZip && e instanceof ActivityFileError) out.otherFiles++; else problem(name, e); } // An export holds rides, sleep and settings too.
    onProgress?.(++done);
  };
  const archive = async (name: string, zip: Blob, depth: number) => {
    try {
      for await (const entry of unzip(zip)) {
        if (wanted.test(entry.name)) await one(entry.name, entry.read, true);
        else if (/\.zip$/i.test(entry.name) && depth < 2) await archive(entry.name, new Blob([(await entry.read()) as BlobPart]), depth + 1);
      }
    } catch (e) { problem(name, e); }
  };
  for (const f of files) {
    if (/\.zip$/i.test(f.name)) await archive(f.name, f, 0);
    else if (f.size > MAX_FILE) problem(f.name, new ActivityFileError("This file is too large to read."));
    else await one(f.name, async () => new Uint8Array(await f.arrayBuffer()), false);
  }
  out.runs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return out;
}
