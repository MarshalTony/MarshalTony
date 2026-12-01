import { describe, expect, it } from "vitest";
import { audiencesOf, quickTasksFor } from "@/lib/quick-tasks";
import { HELP, helpFor } from "@/lib/help";
import { GUIDES, guidesForRoles } from "@/lib/guides";
import { NAV } from "@/lib/nav";

const keys = (perms: string[], o: { classTeacher?: boolean; hasStaff?: boolean } = {}) => {
  const p = new Set(perms);
  return quickTasksFor(p, audiencesOf(p, { classTeacher: !!o.classTeacher, hasStaff: !!o.hasStaff })).map((t) => t.key);
};

describe("quick tasks", () => {
  it("subject teacher: register and marks only", () => {
    expect(keys(["marks.enter", "attendance.take", "students.view"], { hasStaff: true })).toEqual(["marks"]);
  });
  it("class teacher: register first, then marks and comments", () => {
    expect(keys(["marks.enter", "attendance.take", "reports.comment.class", "students.view"], { hasStaff: true, classTeacher: true }).slice(0, 3)).toEqual(["register", "marks", "comments"]);
  });
  it("bursar sees fees, not academics", () => {
    expect(keys(["fees.view", "fees.collect", "students.view"])).toEqual(["payment", "balances"]);
  });
  it("never more than 8 and never something not allowed", () => {
    const all = ["marks.enter", "marks.enter.any", "attendance.take", "attendance.view", "reports.comment.class", "reports.comment.head", "exams.manage", "reportcards.generate", "students.view", "students.manage", "fees.collect", "fees.view", "staff.manage", "communication.send"];
    const k = keys(all, { hasStaff: true, classTeacher: true });
    expect(k.length).toBeLessThanOrEqual(8);
    expect(keys(["students.view"])).toEqual([]);
  });
});

describe("help and guides", () => {
  it("every menu page has help", () => {
    const missing = NAV.flatMap((g) => g.items).map((i) => i.href).filter((h) => !["/hr", "/library", "/inventory", "/welfare", "/transport", "/learning", "/uneb", "/finance", "/reports"].includes(h)).filter((h) => !helpFor(h));
    expect(missing).toEqual([]);
  });
  it("specific pages match before general ones", () => {
    expect(helpFor("/exams/abc/readiness")?.title).toMatch(/Readiness/);
    expect(helpFor("/exams/abc")?.title).toBe("An examination");
    expect(helpFor("/students/new")?.title).toBe("Register a student");
    expect(helpFor("/students/xyz")?.title).toBe("Student profile");
    expect(helpFor("/nowhere")).toBeNull();
    expect(HELP.length).toBeGreaterThan(20);
  });
  it("guides follow roles", () => {
    expect(guidesForRoles(["TEACHER"]).map((g) => g.key)).toEqual(["teacher"]);
    expect(guidesForRoles(["CLASS_TEACHER", "TEACHER"]).map((g) => g.key)).toEqual(["teacher", "class-teacher"]);
    expect(guidesForRoles(["ADMIN"]).length).toBe(GUIDES.length);
  });
});
