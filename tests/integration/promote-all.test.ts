import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { applyPromoteAll, previewPromoteAll } from "@/server/promote-all";
import { adminUser, currentYearAndTerm, RUN, student } from "./helpers";

describe("promote all classes at once", async () => {
  const admin = await adminUser();
  const { year } = await currentYearAndTerm();
  const toYear = await prisma.academicYear.create({ data: { name: `${RUN}-NEXT`, startDate: new Date("2027-02-01"), endDate: new Date("2027-12-03") } });
  const base = 5_000_000 + Math.floor(Math.random() * 1e6) * 10;
  const mk = (n: number, level: "O_LEVEL" | "A_LEVEL", streams: { name: string; combinationCategory?: "ARTS" | "SCIENCES" }[]) =>
    prisma.schoolClass.create({ data: { code: `${RUN}-P${n}`, name: `P${n} ${RUN}`, level, order: base + n, streams: { create: streams } }, include: { streams: { orderBy: { name: "asc" } } } });
  const o1 = await mk(1, "O_LEVEL", [{ name: "A" }, { name: "B" }]);
  const o2 = await mk(2, "O_LEVEL", [{ name: "A" }, { name: "B" }]);
  const o4 = await mk(4, "O_LEVEL", [{ name: "A" }]);
  const a5 = await mk(5, "A_LEVEL", [{ name: "ARTS", combinationCategory: "ARTS" }, { name: "SCIENCE", combinationCategory: "SCIENCES" }]);
  const a6 = await mk(6, "A_LEVEL", [{ name: "A" }, { name: "B" }]);
  const scope = [o1, o2, o4, a5, a6].map((c) => c.id);
  const arts = await prisma.subjectCombination.create({ data: { code: `${RUN}-ART`, name: "Test arts", category: "ARTS" } });
  const sci = await prisma.subjectCombination.create({ data: { code: `${RUN}-SCI`, name: "Test sciences", category: "SCIENCES" } });
  const eng = await prisma.subject.findUniqueOrThrow({ where: { code: "ENG" } });
  const aSubj = await prisma.subject.findFirstOrThrow({ where: { level: "A_LEVEL", isActive: true } });

  const x = await student(o1.id, o1.streams[0].id);
  const y = await student(o1.id, o1.streams[1].id);
  const repeater = await student(o1.id, o1.streams[0].id);
  await prisma.enrollment.create({ data: { studentId: repeater.id, academicYearId: toYear.id, classId: o1.id, streamId: o1.streams[0].id } });
  const z = await student(o2.id, o2.streams[0].id);
  const leaver4 = await student(o4.id, o4.streams[0].id);
  const artsS5 = await student(a5.id, a5.streams[0].id, { combinationId: arts.id });
  const sciS5 = await student(a5.id, a5.streams[1].id, { combinationId: sci.id });
  await prisma.studentSubject.create({ data: { studentId: artsS5.id, subjectId: aSubj.id, academicYearId: year.id } });
  const leaver6 = await student(a6.id, a6.streams[0].id);
  await student(o1.id, o1.streams[0].id, { status: "SUSPENDED" });

  it("previews the move and asks for a stream when S6 streams have no Arts/Sciences setting", async () => {
    const p = await previewPromoteAll(prisma, toYear.id, {}, scope);
    expect(p.promote).toBe(5);
    expect(p.complete).toBe(2);
    expect(p.alreadyInNewYear).toBe(1);
    expect(p.suspended).toBe(1);
    expect(p.problems).toHaveLength(2);
    await expect(prisma.$transaction((tx) => applyPromoteAll(tx, admin.id, toYear.id, p.planKey, {}, scope))).rejects.toThrow(/no stream that matches/);
  });

  const streamMap = { [a5.streams[0].id]: a6.streams[1].id, [a5.streams[1].id]: a6.streams[0].id };

  it("refuses when the choices changed since the preview", async () => {
    const before = await previewPromoteAll(prisma, toYear.id, {}, scope);
    await expect(prisma.$transaction((tx) => applyPromoteAll(tx, admin.id, toYear.id, before.planKey, { streamMap }, scope))).rejects.toThrow(/changed since/);
  });

  it("promotes everyone in one go and cannot promote anyone twice", async () => {
    const p = await previewPromoteAll(prisma, toYear.id, { streamMap }, scope);
    expect(p.problems).toEqual([]);
    const r = await prisma.$transaction((tx) => applyPromoteAll(tx, admin.id, toYear.id, p.planKey, { streamMap }, scope));
    expect(r).toMatchObject({ promoted: 5, completed: 2 });

    const get = (id: string) => prisma.student.findUniqueOrThrow({ where: { id }, include: { enrollments: true, subjects: { where: { academicYearId: toYear.id } } } });
    const sx = await get(x.id), sy = await get(y.id), sz = await get(z.id);
    expect([sx.classId, sx.streamId]).toEqual([o2.id, o2.streams[0].id]);
    expect([sy.classId, sy.streamId]).toEqual([o2.id, o2.streams[1].id]);
    expect(sz.classId).toBe(o4.id); // P2 → the next class up (P4), stream A
    expect(sx.enrollments.find((e) => e.academicYearId === year.id)?.status).toBe("PROMOTED");
    expect(sx.enrollments.find((e) => e.academicYearId === toYear.id)).toMatchObject({ classId: o2.id, status: "ACTIVE" });
    expect(sx.subjects.map((s) => s.subjectId)).toContain(eng.id);

    const art = await get(artsS5.id);
    expect([art.classId, art.streamId]).toEqual([a6.id, a6.streams[1].id]);
    expect(art.subjects.map((s) => s.subjectId)).toEqual([aSubj.id]); // A-Level keeps its own subjects
    expect((await get(sciS5.id)).streamId).toBe(a6.streams[0].id);

    for (const id of [leaver4.id, leaver6.id]) {
      const l = await get(id);
      expect(l.status).toBe("GRADUATED");
      expect(l.enrollments.find((e) => e.academicYearId === year.id)?.status).toBe("COMPLETED");
      expect(l.enrollments.some((e) => e.academicYearId === toYear.id)).toBe(false);
    }
    const rep = await get(repeater.id);
    expect(rep.classId).toBe(o1.id);

    const again = await previewPromoteAll(prisma, toYear.id, { streamMap }, scope);
    expect(again.moves).toEqual([]);
    expect(again.alreadyInNewYear).toBe(6);
    await expect(prisma.$transaction((tx) => applyPromoteAll(tx, admin.id, toYear.id, again.planKey, { streamMap }, scope))).rejects.toThrow(/Nobody is left/);
    const log = await prisma.auditLog.findFirst({ where: { action: "PROMOTE_ALL", entityId: toYear.id } });
    expect(log).not.toBeNull();
  });
});
