import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { matchHome, type GeoDistrict, HOME_TEXT_KEYS } from "@/lib/home-location";

/** Reads public/geo/ug (traced into the server bundle, see next.config.ts) once per server instance. */
const dir = path.join(process.cwd(), "public", "geo", "ug");
let districts: { id: number; name: string }[] | null = null;
const files = new Map<number, GeoDistrict | null>();

function districtList() {
  if (!districts) {
    try { districts = JSON.parse(readFileSync(path.join(dir, "districts.json"), "utf8")); } catch { districts = []; }
  }
  return districts!;
}
function load(id: number): GeoDistrict | null {
  if (!files.has(id)) {
    try { files.set(id, JSON.parse(readFileSync(path.join(dir, "d", `${id}.json`), "utf8"))); } catch { files.set(id, null); }
  }
  return files.get(id)!;
}

/** Typed names (Excel import, Quick registration, Bulk edit) → the list's spelling + village id where found. */
export function matchUgandaHome(typed: Partial<Record<(typeof HOME_TEXT_KEYS)[number], string | null | undefined>>) {
  return matchHome(typed, districtList(), load);
}
