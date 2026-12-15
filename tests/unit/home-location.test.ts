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
