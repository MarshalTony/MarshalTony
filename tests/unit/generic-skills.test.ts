import { describe, expect, it } from "vitest";
import { addSkill, DEFAULT_SKILLS, parseSkill, skillText } from "@/lib/generic-skills";

describe("generic skills", () => {
  it("has the school's 20 starting skills", () => {
    expect(DEFAULT_SKILLS).toHaveLength(20);
    expect(new Set(DEFAULT_SKILLS.map(([n]) => n)).size).toBe(20);
  });
  it("stores and reads name – description", () => {
    const t = skillText("Teamwork skills", "Working effectively with others to achieve common goals.");
    expect(parseSkill(t)).toEqual({ name: "Teamwork skills", description: "Working effectively with others to achieve common goals." });
    expect(parseSkill("Adaptability")).toEqual({ name: "Adaptability", description: "" });
    expect(parseSkill("Self-management - Taking responsibility").name).toBe("Self-management");
  });
  it("adds a skill to a remark", () => {
    expect(addSkill("", "Teamwork skills")).toBe("Shows teamwork skills.");
    expect(addSkill("Good grasp of Cells.", "Critical thinking")).toBe("Good grasp of Cells; shows critical thinking.");
    expect(addSkill("Good grasp of Cells; shows critical thinking.", "Critical thinking")).toBe("Good grasp of Cells; shows critical thinking.");
    const long = "x".repeat(195);
    expect(addSkill(long, "Communication skills")).toBe(long); // would pass 200 characters
  });
});
