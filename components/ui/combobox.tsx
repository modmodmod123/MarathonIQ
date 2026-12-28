"use client";
import { useId, useState, type ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { Input } from "./form";

export interface Suggestion { id: string; label: string; hint?: string }
/** A text field with suggestions. The runner may always type something that is not in the list. */
export function Combobox({ value, onText, onPick, options, label, ...props }: Omit<ComponentProps<"input">, "value" | "onChange"> & { value: string; onText: (text: string) => void; onPick: (s: Suggestion) => void; options: Suggestion[]; label: string }) {
  const list = useId(), [open, setOpen] = useState(false), [active, setActive] = useState(-1), shown = open && options.length > 0, current = shown && active < options.length ? active : -1;
  const pick = (s: Suggestion) => { onPick(s); setOpen(false); setActive(-1); };
  return (
    <span className="relative block">
      <Input {...props} role="combobox" autoComplete="off" aria-expanded={shown} aria-controls={list} aria-autocomplete="list" aria-activedescendant={current >= 0 ? `${list}-${current}` : undefined} value={value}
        onChange={(e) => { onText(e.target.value); setOpen(true); setActive(-1); }} onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (!options.length) return; e.preventDefault(); setOpen(true); setActive(e.key === "ArrowDown" ? (current + 1) % options.length : current <= 0 ? options.length - 1 : current - 1); }
          else if (e.key === "Enter" && current >= 0) { e.preventDefault(); pick(options[current]); }
          else if (e.key === "Escape" && shown) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
        }} />
      <span role="listbox" id={list} aria-label={label} className={cn("absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-md border border-muted bg-elevated py-1", !shown && "hidden")}>
        {shown && options.map((o, n) => (
          // Pressing the mouse must not take focus from the field, or the list would close before the click lands.
          <span key={o.id} role="option" id={`${list}-${n}`} aria-selected={n === current} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)} onMouseMove={() => setActive(n)}
            className={cn("flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-3 px-3.5 py-2 text-[15px]", n === current && "bg-brand text-on-brand")}><span>{o.label}</span>{o.hint && <span className={cn("text-sm", n === current ? "text-on-brand" : "text-soft")}>{o.hint}</span>}</span>
        ))}
      </span>
      <span role="status" className="sr-only">{shown ? `${options.length} ${options.length === 1 ? "suggestion" : "suggestions"}` : ""}</span>
    </span>
  );
}
