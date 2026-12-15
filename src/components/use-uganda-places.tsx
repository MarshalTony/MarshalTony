"use client";
import * as React from "react";
import { placeOptions, samePlace, type GeoDistrict } from "@/lib/home-location";

export type PlaceNames = { district?: string; subCounty?: string; parish?: string };

/**
 * For grids (Quick registration, Bulk edit): Uganda's districts, and each typed district's file loaded when needed,
 * so typed boxes can suggest sub-counties, parishes and villages (a <datalist> per list, shared by the rows).
 */
export function useUgandaPlaces() {
  const [districts, setDistricts] = React.useState<{ id: number; name: string }[]>([]);
  const [files, setFiles] = React.useState<Record<number, GeoDistrict>>({});
  const asked = React.useRef(new Set<number>());
  React.useEffect(() => {
    fetch("/geo/ug/districts.json").then((r) => (r.ok ? r.json() : [])).then(setDistricts).catch(() => {});
  }, []);
  const districtOf = React.useCallback((name?: string) => (name ? districts.find((d) => samePlace(d.name, name)) ?? null : null), [districts]);

  /** Loads the files of the districts typed in these rows (once each). */
  const want = React.useCallback((names: (string | undefined)[]) => {
    for (const n of names) {
      const d = districtOf(n);
      if (!d || asked.current.has(d.id)) continue;
      asked.current.add(d.id);
      fetch(`/geo/ug/d/${d.id}.json`).then((r) => (r.ok ? r.json() : null)).then((f: GeoDistrict | null) => { if (f) setFiles((x) => ({ ...x, [d.id]: f })); }).catch(() => {});
    }
  }, [districtOf]);

  /** The datalist id for a level of this row ("" when there is nothing to suggest yet), and the lists to render. */
  const lists = new Map<string, string[]>();
  const listFor = (level: 1 | 2 | 3 | 4, n: PlaceNames): string => {
    if (level === 1) { if (!lists.has("ug-d")) lists.set("ug-d", districts.map((d) => d.name)); return "ug-d"; }
    const d = districtOf(n.district);
    const f = d ? files[d.id] ?? null : null;
    if (!f) return "";
    const key = `ug-${level}-${d!.id}-${level >= 3 ? (n.subCounty ?? "").toLowerCase() : ""}-${level === 4 ? (n.parish ?? "").toLowerCase() : ""}`.replace(/[^a-z0-9-]/g, "_");
    if (!lists.has(key)) lists.set(key, placeOptions(f, level as 2 | 3 | 4, n));
    return lists.get(key)!.length ? key : "";
  };
  /** Call after the rows in the JSX (so every listFor of this render has run). */
  const renderLists = () => [...lists].map(([id, opts]) => <datalist key={id} id={id}>{opts.map((o) => <option key={o} value={o} />)}</datalist>);
  return { want, listFor, renderLists, ready: districts.length > 0 };
}
