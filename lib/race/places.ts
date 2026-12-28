import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

/**
 * Every town over 1,000 people, with its time zone, altitude and usual weather. It ships with the app, so looking up
 * a race sends nothing about the runner to anyone. Built by scripts/build-race-data.py, which lists the sources.
 */
export interface Place { id: number; name: string; country: string; region: string; lat: number; lon: number; population: number; timeZone: string; altitude: number | null }
interface Data { zones: string[]; rows: string[]; keys: string[]; names: Map<string, number> }
let text: string | null = null, data: Data | null = null, climate: { cells: Uint32Array; heights: Int16Array; body: Uint8Array } | null = null;

export const fold = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const read = (file: string) => gunzipSync(readFileSync(join(process.cwd(), "data", file)));

const file = () => (text ??= read("places.tsv.gz").toString("utf8"));
/** Prepares the search. Looking up one place by its id does not need this. */
function load(): Data {
  if (data) return data;
  const [zones, ...rows] = file().split("\n"), names = new Map<string, number>(), keys = rows.map((r) => {
    const f = r.split("\t"), key = fold(f[1]);
    names.set(`${key}|${f[2]}|${f[3]}`, (names.get(`${key}|${f[2]}|${f[3]}`) ?? 0) + 1);
    // "|" starts each name, so a search can tell the start of a name from the middle.
    return `|${key}${f[9] ? `|${f[9].split("|").map(fold).join("|")}` : ""}`;
  });
  return (data = { zones: zones.split("\t"), rows, keys, names });
}
function parse(row: string, zones: string[]): Place {
  const f = row.split("\t");
  return { id: Number(f[0]), name: f[1], country: f[2], region: f[3], lat: Number(f[4]), lon: Number(f[5]), population: Number(f[6]), timeZone: zones[Number(f[7])], altitude: f[8] === "" ? null : Number(f[8]) };
}
const at = (d: Data, n: number) => parse(d.rows[n], d.zones);
export function placeById(id: number | null | undefined): Place | null {
  if (id == null) return null;
  const all = file(), from = all.indexOf(`\n${id}\t`);
  if (from < 0) return null;
  const end = all.indexOf("\n", from + 1);
  return parse(all.slice(from + 1, end < 0 ? undefined : end), all.slice(0, all.indexOf("\n")).split("\t"));
}
const countries = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (code: string) => { try { return countries.of(code) ?? code; } catch { return code; } };
export const placeLabel = (p: Place) => [p.name, p.region, countryName(p.country)].filter((x, n, a) => x && a.indexOf(x) === n).join(", ");

const near = (a: Place, b: Place) => ((a.lat - b.lat) ** 2 + ((a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180)) ** 2) ** 0.5 * 111;
/** Rows are sorted by population, so the first matches are the best known. Exact names come first. "dublin, ohio" narrows by region or country. */
export function searchPlaces(query: string, limit = 8): { id: number; label: string; hint: string }[] {
  const [name, ...rest] = query.slice(0, 80).split(",").map(fold), filter = rest.filter(Boolean);
  if (!name || name.length < 2) return [];
  const d = load(), exact: number[] = [], starts: number[] = [];
  for (let n = 0; n < d.keys.length && (exact.length < limit || filter.length); n++) {
    const k = d.keys[n], i = k.indexOf(`|${name}`);
    if (i < 0) continue;
    if (filter.length) {
      const f = d.rows[n].split("\t"), where = `${fold(f[3])} ${fold(countryName(f[2]))} ${f[2].toLowerCase()}`;
      if (!filter.every((x) => where.includes(x))) continue;
    }
    if (`${k}|`.includes(`|${name}|`)) exact.push(n); else if (starts.length < limit) starts.push(n);
    if (exact.length >= limit) break;
  }
  return [...exact, ...starts].slice(0, limit).map((n) => {
    const p = at(d, n), twin = (d.names.get(`${fold(p.name)}|${p.country}|${p.region}`) ?? 0) > 1;
    // Towns that share a name are told apart by the nearest city.
    let hint = "";
    if (twin) for (let m = 0; m < d.rows.length; m++) { const c = at(d, m); if (c.population < 100_000) break; if (c.id !== p.id && c.country === p.country && near(p, c) < 60) { hint = `near ${c.name}`; break; } }
    return { id: p.id, label: placeLabel(p), hint };
  });
}

/** Average weather for a month (1 to 12) at a local solar hour, corrected for the town's own altitude. About a 50 km area, 2001 to 2020. */
export function climateAt(p: Place, month: number) {
  if (!climate) {
    const raw = read("climate.bin.gz"), b = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), n = new DataView(b).getUint32(0, true);
    climate = { cells: new Uint32Array(b, 4, n), heights: new Int16Array(b, 4 + n * 4, n), body: new Uint8Array(b, 4 + n * 6) };
  }
  const id = Math.round((p.lat + 90) / 0.5) * 576 + (Math.round((p.lon + 180) / 0.625) % 576), { cells, heights, body } = climate;
  let lo = 0, hi = cells.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cells[mid] < id) lo = mid + 1; else hi = mid; }
  if (cells[lo] !== id) return null;
  const from = (lo * 12 + month - 1) * 11, degrees = (n: number) => body[from + n] / 2 - 64;
  // Air cools by about 6.5 °C for every 1,000 m.
  const shift = p.altitude == null ? 0 : ((heights[lo] - p.altitude) * 6.5) / 1000;
  return {
    temperature: (solarHour: number) => { const x = (((solarHour % 24) + 24) % 24) / 3, a = Math.floor(x) % 8; return degrees(a) + (degrees((a + 1) % 8) - degrees(a)) * (x - Math.floor(x)) + shift; },
    dewPoint: degrees(8) + shift, rain: body[from + 9] / 5, wind: body[from + 10] / 10,
  };
}
