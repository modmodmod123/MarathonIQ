import { ActivityFileError, checked, type ActivityFile } from "./activity-file";

/** Reads the session summaries of a FIT file, the original format of Garmin, COROS, Suunto, Wahoo and most other watches. */
const FIT_EPOCH = 631_065_600, SESSION = 18, RUNNING = 1;
const START = 2, SPORT = 5, ELAPSED = 7, TIMER = 8, DISTANCE = 9, AVG_HR = 16;
interface Definition { global: number; little: boolean; size: number; fields: { num: number; at: number; size: number }[] }

export const isFit = (b: Uint8Array) => b.length > 14 && b[8] === 0x2e && b[9] === 0x46 && b[10] === 0x49 && b[11] === 0x54;
export function parseFit(b: Uint8Array): ActivityFile[] {
  if (!isFit(b)) throw new ActivityFileError("This is not a FIT file.");
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength), defs = new Map<number, Definition>(), sessions: Record<number, number>[] = [];
  let p = b[0];
  const end = Math.min(p + view.getUint32(4, true), b.length);
  try {
    while (p < end) {
      const head = b[p++], compressed = (head & 0x80) !== 0, local = compressed ? (head >> 5) & 3 : head & 15;
      if (!compressed && head & 0x40) {
        const little = b[p + 1] === 0, global = view.getUint16(p + 2, little), count = b[p + 4], fields: Definition["fields"] = [];
        let size = 0;
        p += 5;
        for (let n = 0; n < count; n++, p += 3) { fields.push({ num: b[p], at: size, size: b[p + 1] }); size += b[p + 1]; }
        if (head & 0x20) { const extra = b[p++]; for (let n = 0; n < extra; n++, p += 3) size += b[p + 1]; }
        defs.set(local, { global, little, size, fields });
        continue;
      }
      const def = defs.get(local);
      if (!def) throw new RangeError();
      if (def.global === SESSION) {
        const row: Record<number, number> = {};
        for (const f of def.fields) {
          const at = p + f.at, v = f.size === 4 ? view.getUint32(at, def.little) : f.size === 2 ? view.getUint16(at, def.little) : f.size === 1 ? b[at] : null;
          if (v != null && v !== [0, 0xff, 0xffff, 0, 0xffffffff][f.size]) row[f.num] = v; // All bits set means "not recorded".
        }
        sessions.push(row);
      }
      p += def.size;
    }
  } catch { if (!sessions.length) throw new ActivityFileError("This FIT file is damaged or incomplete."); }
  if (!sessions.length) throw new ActivityFileError("This FIT file holds no activity.");
  const runs = sessions.filter((s) => s[SPORT] === RUNNING);
  if (!runs.length) throw new ActivityFileError("This is not a run. Only runs can be imported.");
  return runs.map((s) => checked({ startedAt: s[START] ? new Date((s[START] + FIT_EPOCH) * 1000).toISOString() : "", km: s[DISTANCE] ? s[DISTANCE] / 100_000 : null, seconds: Math.round((s[TIMER] ?? s[ELAPSED] ?? 0) / 1000), hr: s[AVG_HR] ?? null }));
}
