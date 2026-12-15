import { describe, expect, it } from "vitest";
import { homeLine, normalizeHome } from "@/lib/home-location";

describe("home location", () => {
  it("keeps the Uganda levels, tidied", () => {
    const h = normalizeHome({ homeCountry: "Uganda", homeDistrict: " Bushenyi ", homeCounty: "Bushenyi-Ishaka Municipality", homeSubCounty: "Central Division", homeParish: "Bunyarigi Ward", homeVillage: "Kashekye", homeVillageId: "2881" });
    expect(h).toEqual({ homeCountry: "Uganda", homeDistrict: "Bushenyi", homeCounty: "Bushenyi-Ishaka Municipality", homeSubCounty: "Central Division", homeParish: "Bunyarigi Ward", homeVillage: "Kashekye", homeVillageId: 2881 });
    expect(homeLine(h)).toBe("Kashekye, Bunyarigi Ward, Central Division, Bushenyi-Ishaka Municipality, Bushenyi");
  });
  it("outside Uganda keeps only the country", () => {
    const h = normalizeHome({ homeCountry: "Kenya", homeDistrict: "Bushenyi", homeVillage: "X", homeVillageId: 5 });
    expect(h).toMatchObject({ homeCountry: "Kenya", homeDistrict: null, homeVillage: null, homeVillageId: null });
    expect(homeLine(h)).toBe("Kenya");
  });
  it("a typed village has no id; empty means Uganda", () => {
    expect(normalizeHome({ homeVillage: "New cell", homeVillageId: "" })).toMatchObject({ homeCountry: "Uganda", homeVillage: "New cell", homeVillageId: null });
    expect(normalizeHome({ homeVillageId: 7 }).homeVillageId).toBeNull();
  });
});

describe("matchHome (typed names → the Uganda list)", async () => {
  const { readFileSync } = await import("node:fs");
  const { matchHome } = await import("@/lib/home-location");
  const districts = JSON.parse(readFileSync("public/geo/ug/districts.json", "utf8"));
  const load = (id: number) => JSON.parse(readFileSync(`public/geo/ug/d/${id}.json`, "utf8"));
  const m = (t: Record<string, string>) => matchHome(t, districts, load);

  it("fixes the spelling and fills the levels in between", () => {
    const r = m({ homeDistrict: "BUSHENYI district", homeSubCounty: "central division", homeParish: "bunyarigi", homeVillage: "kashekye" });
    expect(r.notFound).toEqual([]);
    expect(r.home).toMatchObject({ homeDistrict: "Bushenyi", homeCounty: "Bushenyi-Ishaka Municipality", homeSubCounty: "Central Division", homeParish: "Bunyarigi Ward", homeVillage: "Kashekye", homeVillageId: 2881 });
  });
  it("a district alone, or a sub-county alone, is fine", () => {
    expect(m({ homeDistrict: "bushenyi" }).home).toMatchObject({ homeDistrict: "Bushenyi", homeCounty: null, homeVillageId: null });
    expect(m({ homeDistrict: "Bushenyi", homeSubCounty: "Kyamuhunga" }).home).toMatchObject({ homeCounty: "Igara County West", homeSubCounty: "Kyamuhunga", homeParish: null });
  });
  it("keeps names that are not in the list as typed and says which", () => {
    const r = m({ homeDistrict: "Bushenyi", homeSubCounty: "Kyamuhunga", homeVillage: "Nowhere Village X" });
    expect(r.home.homeSubCounty).toBe("Kyamuhunga");
    expect(r.home.homeVillage).toBe("Nowhere Village X");
    expect(r.home.homeVillageId).toBeNull();
    expect(r.notFound).toEqual(["Village / cell (LC 1)"]);
    expect(m({ homeDistrict: "Atlantis", homeVillage: "Y" }).notFound).toEqual(["District"]);
  });
  it("nothing typed → nothing", () => {
    expect(m({}).home).toMatchObject({ homeCountry: "Uganda", homeDistrict: null });
  });
});
