import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { combinationFromSubjects, combinationMismatches, streamForCombination } from "@/server/combination-stream";
import { adminUser, currentYearAndTerm, RUN, student } from "./helpers";

describe("S5–S6: the combination follows the subjects", async () => {
  const admin = await adminUser();
  const { year } = await currentYearAndTerm();
  const cls = await prisma.schoolClass.create({
    data: { code: `${RUN}-CB`, name: `Test ${RUN} CB`, level: "A_LEVEL", order: 2000 + Math.floor(Math.random() * 1e6), streams: { create: [{ name: "ARTS" }, { name: "SCIENCE" }] } },
    include: { streams: { orderBy: { name: "asc" } } },
  });
  const [arts, science] = cls.streams;
  const subj = async (...codes: string[]) => (await prisma.subject.findMany({ where: { code: { in: codes } }, select: { id: true } })).map((s) => s.id);
  const bca = await prisma.subjectCombination.findUniqueOrThrow({ where: { code: "BCA" } });
  const legIct = await subj("A-LIT", "A-ENT", "A-GEO", "GP", "S-ICT");
  const bcaSubjects = await subj("A-BIO", "A-CHE", "A-AGR", "GP", "S-MTC");

  it("Literature, Entrepreneurship, Geography + Sub-ICT → LEG/ICT (added once), in the Arts stream", async () => {
    const s = await student(cls.id, science.id, { combinationId: bca.id });
    await prisma.studentSubject.createMany({ data: legIct.map((subjectId) => ({ studentId: s.id, subjectId, academicYearId: year.id })) });

    const wrong = (await combinationMismatches(prisma, year.id)).find((x) => x.id === s.id);
    expect(wrong).toMatchObject({ from: "BCA" });
    expect(wrong!.becomes).toMatch(/^LEG\/ICT/);

    const c = await prisma.$transaction((tx) => combinationFromSubjects(tx, legIct, { currentId: bca.id, userId: admin.id }));
    expect(c.code).toMatch(/^LEG\/ICT/);
    const combo = await prisma.subjectCombination.findUniqueOrThrow({ where: { id: c.id! }, include: { subjects: { include: { subject: true } } } });
    expect(combo.category).toBe("ARTS");
    expect(combo.subjects.map((x) => x.subject.code).sort()).toEqual(["A-ENT", "A-GEO", "A-LIT", "GP", "S-ICT"]);
    // the same subjects again (any order) → the same combination, nothing new
    const again = await prisma.$transaction((tx) => combinationFromSubjects(tx, [...legIct].reverse(), { userId: admin.id }));
    expect(again).toEqual({ id: c.id, code: c.code, created: false });
    expect(await prisma.subjectCombination.count({ where: { code: { startsWith: "LEG/ICT" } } })).toBeGreaterThanOrEqual(1);

    expect(await streamForCombination(prisma, cls.id, c.id, science.id)).toBe(arts.id);
    await prisma.student.update({ where: { id: s.id }, data: { combinationId: c.id } });
    expect((await combinationMismatches(prisma, year.id)).some((x) => x.id === s.id)).toBe(false);
  });

  it("the BCA subjects keep BCA; an incomplete choice gives no combination", async () => {
    const c = await prisma.$transaction((tx) => combinationFromSubjects(tx, bcaSubjects, { userId: admin.id }));
    expect(c).toEqual({ id: bca.id, code: "BCA", created: false });
    const none = await prisma.$transaction((tx) => combinationFromSubjects(tx, legIct.slice(0, 2), { userId: admin.id }));
    expect(none.id).toBeNull();
  });
});
