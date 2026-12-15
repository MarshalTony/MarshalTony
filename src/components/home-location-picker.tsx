"use client";
import * as React from "react";
import { Input, Label, Select } from "./ui/input";
import { COUNTRIES, LEVELS, UGANDA, type HomeLocation } from "@/lib/home-location";

/** public/geo/ug/d/<id>.json: [county, [[subCounty, [[parish, [[villageId, village], …]], …]], …]] */
type Village = [number, string];
type Parish = [string, Village[]];
type SubCounty = [string, Parish[]];
type County = [string, SubCounty[]];
type DistrictFile = { id: number; name: string; c: County[] };

const OTHER = "__other__";
const lower = (s: string) => s.toLowerCase();

/**
 * Home location on the student form: Country (Uganda first), then District → County → Sub-county → Parish → Village / LC 1,
 * each list narrowed by the one before. "Not in the list" at any level lets the office type that level and the ones
 * below (e.g. a new district). Writes hidden inputs homeCountry … homeVillage and homeVillageId.
 */
export function HomeLocationPicker({ value, className = "sm:col-span-3" }: { value?: Partial<HomeLocation> | null; className?: string }) {
  const v = value ?? {};
  const startCountry = v.homeCountry && !(COUNTRIES as readonly string[]).includes(v.homeCountry) ? "Other" : (v.homeCountry ?? UGANDA);
  const [country, setCountry] = React.useState<string>(startCountry);
  const [otherCountry, setOtherCountry] = React.useState(startCountry === "Other" ? (v.homeCountry ?? "") : "");
  // names[i] = chosen/typed name per level; typed[i] = that level is typed by hand (and so are those below)
  const [names, setNames] = React.useState<string[]>([v.homeDistrict ?? "", v.homeCounty ?? "", v.homeSubCounty ?? "", v.homeParish ?? "", v.homeVillage ?? ""]);
  const [villageId, setVillageId] = React.useState<number | null>(v.homeVillageId ?? null);
  const [typedFrom, setTypedFrom] = React.useState<number>(99); // first level typed by hand
  const [districts, setDistricts] = React.useState<{ id: number; name: string }[] | null>(null);
  const [file, setFile] = React.useState<DistrictFile | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  const uganda = country === UGANDA;

  // District list (once), then the chosen district's file.
  React.useEffect(() => {
    if (!uganda || districts) return;
    fetch("/geo/ug/districts.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setDistricts).catch(() => { setFailed(true); setTypedFrom(0); });
  }, [uganda, districts]);
  const districtId = districts?.find((d) => lower(d.name) === lower(names[0]))?.id ?? null;
  React.useEffect(() => {
    if (!uganda || districtId === null) { setFile(null); return; }
    if (file?.id === districtId) return;
    setLoading(true);
    fetch(`/geo/ug/d/${districtId}.json`).then((r) => (r.ok ? r.json() : Promise.reject())).then((f: DistrictFile) => setFile(f)).catch(() => setFailed(true)).finally(() => setLoading(false));
  }, [uganda, districtId, file?.id]);

  // When a saved record has names that are not in the lists, show those levels as typed.
  React.useEffect(() => {
    if (!districts || typedFrom !== 99) return;
    if (names[0] && districtId === null) { setTypedFrom(0); return; }
    if (!file || file.id !== districtId) return;
    const lists = optionsFor(file, names);
    for (let i = 1; i < 5; i++) {
      if (names[i] && !lists[i].some((o) => lower(o) === lower(names[i]))) { setTypedFrom(i); return; }
    }
  }, [districts, file, districtId, names, typedFrom]);

  const lists = optionsFor(file && file.id === districtId ? file : null, names);
  // Saved names in another style (e.g. "BUSHENYI") take the list's spelling, so the lists show them as chosen.
  React.useEffect(() => {
    const canon = names.map((n, i) => {
      const opts = i === 0 ? (districts ?? []).map((d) => d.name) : lists[i];
      return opts.find((o) => o !== n && lower(o) === lower(n)) ?? n;
    });
    if (canon.some((c, i) => c !== names[i])) setNames(canon);
  }, [districts, lists, names]);
  const set = (i: number, val: string) => {
    if (val === OTHER) { setTypedFrom(i); setNames((n) => n.map((x, j) => (j >= i ? "" : x))); setVillageId(null); return; }
    setNames((n) => n.map((x, j) => (j === i ? val : j > i ? "" : x)));
    if (i === 4 && file) setVillageId(villageIdOf(file, [...names.slice(0, 4), val]));
    else setVillageId(null);
  };
  const typeIt = (i: number, val: string) => { setNames((n) => n.map((x, j) => (j === i ? val : x))); setVillageId(null); };
  const backToList = (i: number) => { setTypedFrom(99); setNames((n) => n.map((x, j) => (j >= i ? "" : x))); setVillageId(null); };

  const savedCountry = country === "Other" ? otherCountry.trim() || "Other" : country;
  return (
    <div className={`space-y-3 ${className}`}>
      <input type="hidden" name="homeCountry" value={savedCountry} />
      {LEVELS.map((l, i) => <input key={l.key} type="hidden" name={l.key} value={uganda ? names[i] : ""} />)}
      <input type="hidden" name="homeVillageId" value={uganda && villageId ? String(villageId) : ""} />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="home-country">Home country</Label>
          <Select id="home-country" value={country} onChange={(e) => setCountry(e.target.value)}>
            {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </div>
        {country === "Other" && (
          <div className="space-y-1">
            <Label htmlFor="home-country-other">Which country?</Label>
            <Input id="home-country-other" value={otherCountry} onChange={(e) => setOtherCountry(e.target.value)} maxLength={80} />
          </div>
        )}
      </div>

      {uganda ? (
        <div className="grid gap-3 sm:grid-cols-3" data-home-levels>
          {LEVELS.map((l, i) => {
            const id = `home-${l.key}`;
            const parentReady = i === 0 ? !!districts || typedFrom === 0 : !!names[i - 1];
            if (i >= typedFrom) {
              return (
                <div key={l.key} className="space-y-1">
                  <Label htmlFor={id}>{l.label}</Label>
                  <Input id={id} value={names[i]} onChange={(e) => typeIt(i, e.target.value)} maxLength={80} placeholder={`Type the ${l.label.split(" ")[0].toLowerCase()}`} />
                  {i === typedFrom && !failed && <button type="button" onClick={() => backToList(i)} className="text-xs text-brand-700 underline">Choose from the list instead</button>}
                </div>
              );
            }
            const opts = i === 0 ? (districts ?? []).map((d) => d.name) : lists[i];
            return (
              <div key={l.key} className="space-y-1">
                <Label htmlFor={id}>{l.label}</Label>
                <Select id={id} value={names[i]} onChange={(e) => set(i, e.target.value)} disabled={!parentReady || (i > 0 && loading)}>
                  <option value="">{!parentReady ? `Choose the ${LEVELS[i - 1]?.label.split(" ")[0].toLowerCase() ?? "district"} first` : i > 0 && loading ? "Loading…" : `— ${l.label.split(" ")[0]} —`}</option>
                  {opts.map((o) => <option key={o} value={o}>{o}</option>)}
                  {parentReady && <option value={OTHER}>Not in the list — type it…</option>}
                </Select>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-slate-500">Outside Uganda: write the town or region in <b>Home address</b>.</p>
      )}
      {failed && uganda && <p className="text-xs text-amber-700">The list of places could not be loaded — type the names instead.</p>}
    </div>
  );
}

/** Options for each level given the names chosen above it. */
function optionsFor(f: DistrictFile | null, names: string[]): string[][] {
  const out: string[][] = [[], [], [], [], []];
  if (!f) return out;
  out[1] = f.c.map((c) => c[0]);
  const c = f.c.find((x) => lower(x[0]) === lower(names[1])); if (!c) return out;
  out[2] = c[1].map((s) => s[0]);
  const s = c[1].find((x) => lower(x[0]) === lower(names[2])); if (!s) return out;
  out[3] = s[1].map((p) => p[0]);
  const p = s[1].find((x) => lower(x[0]) === lower(names[3])); if (!p) return out;
  out[4] = p[1].map((v) => v[1]);
  return out;
}
function villageIdOf(f: DistrictFile, names: string[]): number | null {
  const c = f.c.find((x) => lower(x[0]) === lower(names[1]));
  const s = c?.[1].find((x) => lower(x[0]) === lower(names[2]));
  const p = s?.[1].find((x) => lower(x[0]) === lower(names[3]));
  return p?.[1].find((v) => lower(v[1]) === lower(names[4]))?.[0] ?? null;
}
