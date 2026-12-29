"use client";
import { MapPin } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { findPlaces } from "@/actions/race";
import { Combobox, type Suggestion } from "@/components/ui/combobox";
import { Choices, Field, Input } from "@/components/ui/form";
import { knownRace, KNOWN_RACES } from "@/lib/race/catalogue";

const plain = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
type Form = UseFormReturn<any, unknown, any>;

/** Which race it is. Picking one from the lists fills in the rest, and any race in the world works by choosing its town. */
export function RaceFields({ form, error, quick }: { form: Form; quick?: boolean; error: (path: string) => string | undefined }) {
  const { watch, setValue } = form, name: string = watch("race_name") ?? "", place: string = watch("race_location") ?? "", placeId: number | null = watch("race_place_id"), known = knownRace(watch("race_key"));
  const [query, setQuery] = useState(""), [found, setFound] = useState<{ query: string; items: Suggestion[] }>({ query: "", items: [] });
  const races = useMemo(() => { const q = plain(name.trim()); return q.length < 2 ? [] : KNOWN_RACES.filter((r) => plain(`${r.name} ${r.place}`).split(/[ ,]+/).some((w) => w.startsWith(q)) || plain(r.name).includes(q)).slice(0, 6).map((r) => ({ id: r.key, label: r.name, hint: r.place })); }, [name]);
  useEffect(() => {
    if (query.trim().length < 2) return;
    let live = true;
    // A failed lookup only means no suggestions: the town can still be typed.
    const t = setTimeout(() => { findPlaces(query).then((r) => { if (live) setFound({ query, items: r.map((p) => ({ id: String(p.id), label: p.label, hint: p.hint })) }); }).catch(() => {}); }, 220);
    return () => { live = false; clearTimeout(t); };
  }, [query]);
  const set = (k: string, v: unknown) => setValue(k, v, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
  const pickRace = (key: string) => { const r = knownRace(key)!; set("race_name", r.name); set("race_key", r.key); set("race_location", r.place); set("race_place_id", r.placeId); set("course_terrain", r.terrain ?? ""); setQuery(""); };
  // With the town hidden, a race typed over a known one must not keep the old race's town and hills.
  const typeRace = (t: string) => { set("race_name", t); if (!known) return; set("race_key", null); if (quick) { set("race_location", ""); set("race_place_id", null); set("course_terrain", ""); } };
  const race = (
        <Field label="Marathon" hint={known ? `Usually held in ${known.when}.` : "Any marathon in the world. Type its name."} error={error("race_name")}>{(a) => (
          <Combobox {...a} label="Marathons" placeholder="Dublin Marathon" value={name} options={known ? [] : races} onText={typeRace} onPick={(s) => pickRace(s.id)} />)}</Field>
  );
  if (quick) return race;
  return (
    <>
      <div className="grid items-start gap-5 sm:grid-cols-2">
        {race}
        <Field label="Town or city" hint={placeId ? <span className="inline-flex items-start gap-1.5"><MapPin className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />We know the usual weather, altitude and time zone here.</span> : "Choose it from the list, so your plan can prepare you for the weather, altitude and time zone."} error={error("race_location")}>{(a) => (
          <Combobox {...a} label="Towns and cities" value={place} options={!placeId && found.query === query ? found.items : []} onText={(t) => { set("race_location", t); set("race_place_id", null); if (known) set("race_key", null); setQuery(t); }} onPick={(s) => { set("race_location", s.label); set("race_place_id", Number(s.id)); setQuery(""); }} />)}</Field>
      </div>
      <Choices columns={4} legend="How hilly is the course?" name="course_terrain" value={watch("course_terrain") ?? ""} onChange={(v) => set("course_terrain", v)} options={[{ value: "flat", label: "Flat" }, { value: "rolling", label: "Rolling" }, { value: "hilly", label: "Hilly" }, { value: "", label: "Not sure" }]} />
      {known?.note && <p className="text-[15px] text-soft">{known.note} Check the current route on the official website.</p>}
    </>
  );
}
export const StartTime = ({ form, error }: { form: Form; error?: string }) => <Field label="Start time" optional hint="Local time at the race." error={error}>{(a) => <Input {...a} type="time" {...form.register("race_start_time")} />}</Field>;
