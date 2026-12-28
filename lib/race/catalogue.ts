import type { Terrain } from "@/lib/training/types";

/**
 * Well-known marathons, so a runner can pick one and have its town and course filled in. Any other race works by choosing its town.
 * Names only identify the race. Nothing here is supplied or approved by an organiser, so there are no dates, logos or official claims.
 * Terrain is our reading of published course descriptions, checked in December 2026. Leave it null when sources disagree or say little.
 */
export interface KnownRace { key: string; name: string; placeId: number; place: string; when: string; terrain: Terrain | null; note?: string; /** Finish well below the start. */ downhill?: boolean }
export const KNOWN_RACES: KnownRace[] = [
  { key: "amsterdam", name: "Amsterdam Marathon", placeId: 2759794, place: "Amsterdam, Netherlands", when: "October", terrain: "flat" },
  { key: "athens", name: "Athens Marathon", placeId: 264371, place: "Athens, Greece", when: "November", terrain: "hilly", note: "A long climb from about 10 km to 31 km, then gently down into Athens. Save your legs until the top." },
  { key: "barcelona", name: "Barcelona Marathon", placeId: 3128760, place: "Barcelona, Spain", when: "March", terrain: null, note: "Feels mostly flat, with long, slow rises around 25 km and again near 40 km." },
  { key: "berlin", name: "Berlin Marathon", placeId: 2950159, place: "Berlin, Germany", when: "September", terrain: "flat" },
  { key: "boston", name: "Boston Marathon", placeId: 4930956, place: "Boston, Massachusetts, United States", when: "April", terrain: "hilly", downhill: true, note: "Drops early, then climbs through Newton between about 26 km and 34 km, ending with Heartbreak Hill. Hold back on the early descents." },
  { key: "cape-town", name: "Cape Town Marathon", placeId: 3369157, place: "Cape Town, South Africa", when: "May", terrain: null },
  { key: "chicago", name: "Chicago Marathon", placeId: 4887398, place: "Chicago, Illinois, United States", when: "October", terrain: "flat", note: "Flat until one short rise in the last kilometre." },
  { key: "cork", name: "Cork City Marathon", placeId: 2965140, place: "Cork, Ireland", when: "early June", terrain: "rolling" },
  { key: "dublin", name: "Dublin Marathon", placeId: 2964574, place: "Dublin, Ireland", when: "October", terrain: "rolling", note: "Long drags in the first half towards Castleknock, then climbs at Milltown, Clonskeagh and Roebuck after 32 km." },
  { key: "honolulu", name: "Honolulu Marathon", placeId: 5856195, place: "Honolulu, Hawaii, United States", when: "December", terrain: null, note: "The route goes around Diamond Head on the way out." },
  { key: "london", name: "London Marathon", placeId: 2643743, place: "London, United Kingdom", when: "April", terrain: "flat", note: "Slightly downhill at the start, so it is easy to begin too fast." },
  { key: "mexico-city", name: "Mexico City Marathon", placeId: 3530597, place: "Mexico City, Mexico", when: "late August or early September", terrain: null, note: "Hillier from about 10 km to 25 km, and rising again in the last 10 km." },
  { key: "mumbai", name: "Mumbai Marathon", placeId: 1275339, place: "Mumbai, India", when: "January", terrain: null },
  { key: "new-york", name: "New York City Marathon", placeId: 5128581, place: "New York City, New York, United States", when: "November", terrain: "hilly", note: "Five bridges, each a climb and a descent, and a long rise beside Central Park near the end." },
  { key: "paris", name: "Paris Marathon", placeId: 2988507, place: "Paris, France", when: "April", terrain: null, note: "Downhill at the start, then a series of tunnels along the Seine." },
  { key: "rotterdam", name: "Rotterdam Marathon", placeId: 2747891, place: "Rotterdam, Netherlands", when: "April", terrain: "flat" },
  { key: "singapore", name: "Singapore Marathon", placeId: 1880252, place: "Singapore", when: "December", terrain: null },
  { key: "sydney", name: "Sydney Marathon", placeId: 2147714, place: "Sydney, Australia", when: "late August", terrain: "hilly", note: "Hills throughout, including the Harbour Bridge." },
  { key: "tokyo", name: "Tokyo Marathon", placeId: 1850147, place: "Tokyo, Japan", when: "March", terrain: "flat", note: "Downhill at the start, then flat." },
  { key: "valencia", name: "Valencia Marathon", placeId: 2509954, place: "Valencia, Spain", when: "December", terrain: "flat" },
];
export const knownRace = (key: string | null | undefined) => KNOWN_RACES.find((r) => r.key === key) ?? null;
