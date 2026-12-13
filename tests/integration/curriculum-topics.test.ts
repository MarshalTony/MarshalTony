import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { IMPORT_KINDS } from "@/server/imports/kinds";
import { coverage } from "@/lib/curriculum";
import { adminUser, currentYearAndTerm, testClass } from "./helpers";

describe("curriculum topics import and coverage", async () => {
  const admin = await adminUser();
  const { term } = await currentYearAndTerm();
  const cls = await testClass(61);
  const bio = await prisma.subject.findUniqueOrThrow({ where: { code: "BIO" } });
  const kind = IMPORT_KINDS.curriculum_topics;

  it("checks rows, then adds topics in order and updates existing ones", async () => {
    const rows: { rowNumber: number; values: Record<string, string> }[] = [
      { rowNumber: 2, values: { classCode: cls.code, subject: "BIO", term: "1", topic: "Introduction to Biology", outcomes: "know the branches; use a hand lens" } },
      { rowNumber: 3, values: { classCode: cls.code, subject: "biology", term: "Term 1", topic: "Cells" } },
      { rowNumber: 4, values: { classCode: cls.code, subject: "BIO", term: "2", topic: "Classification" } },
      { rowNumber: 5, values: { classCode: cls.code, subject: "BIO", term: "5", topic: "Bad term" } },
      { rowNumber: 6, values: { classCode: cls.code, subject: "BIO", term: "1", topic: "1. cells" } },
      { rowNumber: 7, values: { classCode: "S9", subject: "NOPE", term: "", topic: "x" } },
    ];
    const checked = await kind.check(rows, {});
    expect(checked.slice(0, 3).map((r) => r.errors)).toEqual([[], [], []]);
    expect(checked[3].errors[0]).toMatch(/must be 1, 2, 3/);
    expect(checked[4].errors[0]).toMatch(/Same topic as row 3/);
    expect(checked[5].errors.length).toBe(2);
    const ok = checked.filter((r) => !r.errors.length);
    expect(await prisma.$transaction((tx) => kind.commit(tx, ok, {}, admin))).toBe("3 topics added, 0 updated.");
    const saved = await prisma.curriculumTopic.findMany({ where: { classId: cls.id }, orderBy: [{ term: "asc" }, { order: "asc" }] });
    expect(saved.map((t) => [t.name, t.term, t.order])).toEqual([["Introduction to Biology", 1, 1], ["Cells", 1, 2], ["Classification", 2, 1]]);
    expect(saved[0].outcomes).toBe("know the branches\nuse a hand lens");

    // Uploading again updates (here: Cells moves to term 2) and adds nothing.
    const again = await kind.check([{ rowNumber: 2, values: { classCode: cls.code, subject: "BIO", term: "2", topic: "cells" } }], {});
    expect(await prisma.$transaction((tx) => kind.commit(tx, again, {}, admin))).toBe("0 topics added, 1 updated.");
    expect((await prisma.curriculumTopic.findFirstOrThrow({ where: { classId: cls.id, name: "cells" } })).term).toBe(2);
  });

  it("coverage counts chapters linked to a topic or with its name", async () => {
    const topics = await prisma.curriculumTopic.findMany({ where: { classId: cls.id, subjectId: bio.id } });
    const intro = topics.find((t) => t.name === "Introduction to Biology")!;
    await prisma.learningActivity.create({ data: { termId: term.id, classId: cls.id, subjectId: bio.id, title: "Intro", topicId: intro.id, createdById: admin.id } });
    const chapters = await prisma.learningActivity.findMany({ where: { termId: term.id, classId: cls.id, subjectId: bio.id } });
    const cov = coverage(topics, chapters.map((c) => ({ id: c.id, title: c.title, topicId: c.topicId, scores: 0 })), 1);
    expect(cov.planned.map((p) => [p.topic.name, !!p.chapter])).toEqual([["Introduction to Biology", true]]);

    // Deleting a topic keeps the chapter (link cleared).
    await prisma.curriculumTopic.delete({ where: { id: intro.id } });
    expect((await prisma.learningActivity.findFirstOrThrow({ where: { classId: cls.id, title: "Intro" } })).topicId).toBeNull();
  });
});
