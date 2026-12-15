/**
 * Student home location: Country, then for Uganda District → County → Sub-county → Parish → Village (LC 1),
 * picked from public/geo/ug (or typed when a place is not in the list).
 */
export const UGANDA = "Uganda";
export const COUNTRIES = [UGANDA, "Kenya", "Tanzania", "Rwanda", "Burundi", "DR Congo", "South Sudan", "Other"] as const;
export const LEVELS = [
  { key: "homeDistrict", label: "District" },
  { key: "homeCounty", label: "County / municipality" },
  { key: "homeSubCounty", label: "Sub-county / division" },
  { key: "homeParish", label: "Parish / ward" },
  { key: "homeVillage", label: "Village / cell (LC 1)" },
] as const;

export type HomeLocation = {
  homeCountry: string | null; homeDistrict: string | null; homeCounty: string | null; homeSubCounty: string | null;
  homeParish: string | null; homeVillage: string | null; homeVillageId: number | null;
};

const clean = (v: string | null | undefined) => { const t = (v ?? "").replace(/\s+/g, " ").trim(); return t ? t.slice(0, 80) : null; };

/** Tidies what the form sent: outside Uganda only the country is kept; a village id only goes with a village name. */
export function normalizeHome(x: Partial<Record<keyof HomeLocation, string | number | null | undefined>>): HomeLocation {
  const country = clean(String(x.homeCountry ?? "")) ?? UGANDA;
  if (country !== UGANDA) return { homeCountry: country, homeDistrict: null, homeCounty: null, homeSubCounty: null, homeParish: null, homeVillage: null, homeVillageId: null };
  const v = { homeDistrict: clean(x.homeDistrict as string), homeCounty: clean(x.homeCounty as string), homeSubCounty: clean(x.homeSubCounty as string), homeParish: clean(x.homeParish as string), homeVillage: clean(x.homeVillage as string) };
  const id = Number(x.homeVillageId);
  return { homeCountry: country, ...v, homeVillageId: v.homeVillage && Number.isInteger(id) && id > 0 ? id : null };
}

/** "Kashekye, Bunyarigi Ward, Central Division, Bushenyi-Ishaka Municipality, Bushenyi" (+ country outside Uganda). */
export function homeLine(s: Partial<HomeLocation>): string {
  const parts = [s.homeVillage, s.homeParish, s.homeSubCounty, s.homeCounty, s.homeDistrict].filter(Boolean) as string[];
  if (s.homeCountry && s.homeCountry !== UGANDA) parts.push(s.homeCountry);
  return parts.join(", ");
}

// ---------------------------------------------------------------- Matching typed names (Excel, Quick registration, Bulk edit)

/** public/geo/ug/d/<id>.json: [county, [[subCounty, [[parish, [[villageId, village], …]], …]], …]] */
export type GeoDistrict = { id: number; name: string; c: [string, [string, [string, [number, string][]][]][]][] };
export const HOME_TEXT_KEYS = ["homeDistrict", "homeCounty", "homeSubCounty", "homeParish", "homeVillage"] as const;

const full = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "");
const loose = (s: string) => full(s.toLowerCase().replace(/\b(district|sub[\s-]?county|subcounty|s\/c|county|parish|ward|village|cell|lc\s*1|lci)\b/g, " "));
/** Same place name, ignoring case, spaces, hyphens and words like "district", "sub-county", "parish", "village". */
export function samePlace(a: string, b: string) {
  return full(a) === full(b) || (loose(a) !== "" && loose(a) === loose(b));
}

type Path = { names: string[]; villageId: number | null };
function nodesAt(f: GeoDistrict, depth: number): Path[] {
  const out: Path[] = [];
  for (const [c, subs] of f.c) {
    if (depth === 1) { out.push({ names: [f.name, c], villageId: null }); continue; }
    for (const [s, parishes] of subs) {
      if (depth === 2) { out.push({ names: [f.name, c, s], villageId: null }); continue; }
      for (const [p, villages] of parishes) {
        if (depth === 3) { out.push({ names: [f.name, c, s, p], villageId: null }); continue; }
        for (const [id, v] of villages) out.push({ names: [f.name, c, s, p, v], villageId: id });
      }
    }
  }
  return out;
}

/**
 * Typed Uganda place names → the list's spelling. Levels left blank above a matched one are filled in when there is
 * only one possibility (e.g. sub-county Kyamuhunga → county Igara County West); the village id is set when the village
 * is found. Names that are not in the list are kept as typed and reported in `notFound` (level labels).
 */
export function matchHome(
  typed: Partial<Record<(typeof HOME_TEXT_KEYS)[number], string | null | undefined>>,
  districts: { id: number; name: string }[],
  load: (id: number) => GeoDistrict | null,
): { home: HomeLocation; notFound: string[] } {
  const t = HOME_TEXT_KEYS.map((k) => clean(typed[k] ?? null));
  const asTyped = (): HomeLocation => normalizeHome({ homeCountry: UGANDA, homeDistrict: t[0], homeCounty: t[1], homeSubCounty: t[2], homeParish: t[3], homeVillage: t[4] });
  if (!t.some(Boolean)) return { home: asTyped(), notFound: [] };
  if (!t[0]) return { home: asTyped(), notFound: [] };
  const d = districts.find((x) => full(x.name) === full(t[0]!)) ?? districts.find((x) => samePlace(x.name, t[0]!));
  const file = d ? load(d.id) : null;
  if (!d || !file) return { home: asTyped(), notFound: [LEVELS[0].label] };

  const given = [1, 2, 3, 4].filter((i) => t[i]);
  if (!given.length) return { home: { ...asTyped(), homeDistrict: file.name }, notFound: [] };
  // Try every typed level first; then without the county (often written differently); then fewer levels from the bottom.
  const tries: number[][] = [given, given.filter((i) => i !== 1)];
  for (let k = given.length - 1; k >= 1; k--) tries.push(given.slice(0, k));
  for (const use of tries) {
    if (!use.length) continue;
    const depth = Math.max(...use);
    const hits = nodesAt(file, depth).filter((p) => use.every((i) => samePlace(p.names[i], t[i]!)));
    if (!hits.length) continue;
    const names: (string | null)[] = [file.name, null, null, null, null];
    for (let i = 1; i <= depth; i++) {
      const agreed = hits.every((h) => h.names[i] === hits[0].names[i]);
      names[i] = agreed ? hits[0].names[i] : t[i];
    }
    const notFound: string[] = [];
    for (const i of given) if (!use.includes(i)) { names[i] = t[i]; notFound.push(LEVELS[i].label); }
    // Below the matched depth, anything typed that was not used stays as typed.
    for (let i = depth + 1; i <= 4; i++) if (t[i] && names[i] == null) names[i] = t[i];
    const villageId = depth === 4 && hits.length === 1 && !notFound.length ? hits[0].villageId : null;
    return {
      home: { homeCountry: UGANDA, homeDistrict: names[0], homeCounty: names[1], homeSubCounty: names[2], homeParish: names[3], homeVillage: names[4], homeVillageId: villageId },
      notFound,
    };
  }
  return { home: { ...asTyped(), homeDistrict: file.name }, notFound: given.map((i) => LEVELS[i].label) };
}

/** Suggestions for a typed level (2 = sub-county, 3 = parish, 4 = village) given the names above it; [] when unknown. */
export function placeOptions(f: GeoDistrict | null, level: 2 | 3 | 4, names: { subCounty?: string; parish?: string }): string[] {
  if (!f) return [];
  const subs = f.c.flatMap(([, s]) => s);
  if (level === 2) return [...new Set(subs.map((s) => s[0]))].sort();
  const inSub = names.subCounty ? subs.filter((s) => samePlace(s[0], names.subCounty!)) : [];
  if (level === 3) return [...new Set(inSub.flatMap((s) => s[1].map((p) => p[0])))].sort();
  if (!names.parish) return [];
  const parishes = (inSub.length ? inSub : subs).flatMap((s) => s[1]).filter((p) => samePlace(p[0], names.parish!));
  return [...new Set(parishes.flatMap((p) => p[1].map((v) => v[1])))].sort();
}
