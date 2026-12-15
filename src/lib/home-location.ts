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
