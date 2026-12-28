"""Builds data/places.tsv.gz and data/climate.bin.gz, the files behind "anywhere in the world" race preparation.

    pip install numpy numcodecs rasterio geonamescache==3.0.2
    python scripts/build-race-data.py

They only need rebuilding to pick up new source data. All three sources allow commercial use with credit, which the race page gives:
  Places    GeoNames, populated places over 1,000 people (CC BY 4.0), from the geonamescache package.
  Climate   NASA POWER climatology 2001 to 2020 by local solar hour (CC BY 4.0), on a grid of about 50 km.
  Altitude  Copernicus DEM GLO-90, read at each place's coordinates.
Elevations are cached in elevations.json in the working directory, because reading 9,500 tiles takes several minutes.
"""
import collections, concurrent.futures as cf, gzip, json, math, os, re, unicodedata, urllib.error, urllib.request
import numpy as np

POWER = "https://nasa-power.s3.us-west-2.amazonaws.com/merra2/temporal/power_merra2_climatology_temporal_lst.zarr/"
HOURS = range(0, 24, 3)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")


def load_places():
    import geonamescache
    root = os.path.join(os.path.dirname(geonamescache.__file__), "data")
    return list(json.load(open(f"{root}/cities1000.json")).values()), json.load(open(f"{root}/us_states.json"))


def load_climate():
    """Monthly means per grid cell: temperature every three hours, dew point, rain, wind, surface pressure."""
    from numcodecs import Blosc
    def get(path):
        for _ in range(5):
            try: return urllib.request.urlopen(POWER + path, timeout=60).read()
            except urllib.error.HTTPError as e:
                if e.code == 404: return None
            except OSError: pass
        raise SystemExit(f"Could not download {path}")
    names = [f"T2M_{h:02d}" for h in HOURS] + ["T2MDEW", "PRECTOTCORR", "WS10M", "PS"]
    meta, blosc = json.loads(get(".zmetadata"))["metadata"], Blosc()
    grids = {}
    for n in names:
        assert meta[f"{n}/.zarray"]["shape"] == [13, 361, 576] and meta[f"{n}/.zarray"]["chunks"] == [13, 30, 30]
        grids[n] = np.full((13, 390, 600), np.nan, "f4")
    def chunk(job):
        n, i, j = job; raw = get(f"{n}/0.{i}.{j}")
        if raw is not None: grids[n][:, i * 30:i * 30 + 30, j * 30:j * 30 + 30] = np.frombuffer(blosc.decode(raw), "<f4").reshape(13, 30, 30)
    with cf.ThreadPoolExecutor(32) as ex: list(ex.map(chunk, [(n, i, j) for n in names for i in range(13) for j in range(20)]))
    out = {}
    for n in names:
        f = meta[f"{n}/.zarray"]["filters"][0]
        out[n] = grids[n][:12, :361, :576] / f["scale"] + f["offset"]
    return out


def load_elevations(places):
    os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif", GDAL_HTTP_MAX_RETRY="4", GDAL_CACHEMAX="256")
    import rasterio
    from rasterio.windows import Window
    cache = "elevations.json"
    known = json.load(open(cache)) if os.path.exists(cache) else {}
    tiles = collections.defaultdict(list)
    for p in places:
        if str(p["geonameid"]) not in known: tiles[(math.floor(p["latitude"]), math.floor(p["longitude"]))].append(p)
    def read(item):
        (a, o), ps = item
        n = f"Copernicus_DSM_COG_30_{'N' if a >= 0 else 'S'}{abs(a):02d}_00_{'E' if o >= 0 else 'W'}{abs(o):03d}_00_DEM"
        try:
            with rasterio.open(f"/vsicurl/https://copernicus-dem-90m.s3.amazonaws.com/{n}/{n}.tif") as s:
                whole, out = s.read(1) if len(ps) > 6 else None, {}
                for p in ps:
                    y, x = s.index(p["longitude"], p["latitude"]); y, x = min(max(y, 0), s.height - 1), min(max(x, 0), s.width - 1)
                    out[str(p["geonameid"])] = round(float(whole[y, x] if whole is not None else s.read(1, window=Window(x, y, 1, 1))[0, 0]))
                return out
        except rasterio.errors.RasterioIOError: return {}
    with cf.ThreadPoolExecutor(24) as ex:
        for part in ex.map(read, tiles.items()): known.update(part)
    json.dump(known, open(cache, "w"))
    return known


fold = lambda s: "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c)).lower()
LATIN = re.compile(r"^[A-Za-z\u00c0-\u024f][A-Za-z\u00c0-\u024f' .-]{3,29}$")


def main():
    places, states = load_places()
    climate, elevations = load_climate(), load_elevations(places)
    places.sort(key=lambda p: (-p["population"], p["geonameid"]))
    zones = sorted({p["timezone"] for p in places})
    zone_at = {z: n for n, z in enumerate(zones)}
    # Average ground height of each cell, from its surface pressure, so temperatures can be corrected for a town that sits higher or lower.
    ground = np.maximum(0, 44330 * (1 - (climate["PS"].mean(axis=0) / 1013.25) ** (1 / 5.255)))
    cell = lambda p: (round((p["latitude"] + 90) / 0.5), round((p["longitude"] + 180) / 0.625) % 576)
    cells = sorted({cell(p) for p in places})
    temps = lambda x: np.clip(np.rint((x + 64) * 2), 0, 255).astype("u1")
    rows = np.stack([temps(climate[f"T2M_{h:02d}"]) for h in HOURS] + [temps(climate["T2MDEW"]), np.clip(np.rint(climate["PRECTOTCORR"] * 5), 0, 255).astype("u1"), np.clip(np.rint(climate["WS10M"] * 10), 0, 255).astype("u1")], axis=1)
    ids = np.array([i * 576 + j for i, j in cells], "<u4")
    heights = np.array([ground[i, j] for i, j in cells]).round().astype("<i2")
    body = np.stack([rows[:, :, i, j] for i, j in cells])  # cell, month, value
    assert body.shape == (len(cells), 12, 11)
    os.makedirs(OUT, exist_ok=True)
    save = lambda name, raw: open(f"{OUT}/{name}", "wb").write(gzip.compress(raw, 9, mtime=0))
    save("climate.bin.gz", np.array([len(cells)], "<u4").tobytes() + ids.tobytes() + heights.tobytes() + body.tobytes())
    lines, missing = ["\t".join(zones)], 0
    for p in places:
        name, own = p["name"].replace("\t", " "), fold(p["name"])
        other = sorted({fold(a) for a in p["alternatenames"] if LATIN.match(a)} - {own}) if p["population"] >= 100_000 else []
        e = elevations.get(str(p["geonameid"]))
        if e is None: missing += 1
        region = states.get(p["admin1code"], {}).get("name", "") if p["countrycode"] == "US" else ""
        lines.append("\t".join([str(p["geonameid"]), name, p["countrycode"], region, f"{p['latitude']:.3f}", f"{p['longitude']:.3f}", str(p["population"]), str(zone_at[p["timezone"]]), "" if e is None else str(max(-450, e)), "|".join(other)]))
    save("places.tsv.gz", "\n".join(lines).encode())
    print(f"{len(places)} places ({missing} without an altitude), {len(cells)} climate cells")


if __name__ == "__main__": main()
