"use server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { action, zs, UserError } from "../action";
import { audit } from "../audit";
import { parseTerm } from "@/lib/curriculum";

const termOf = (v: string | null | undefined) => {
  const t = parseTerm(v);
  if (t === "invalid") throw new UserError("Term must be 1, 2, 3 or empty (any term).");
  return t;
};

/** Add a curriculum topic for an O-Level class and subject. */
export const addTopic = action(
  {
    permission: "academics.manage",
    revalidate: "/academics/topics",
    schema: z.object({ classId: zs.id(), subjectId: zs.id(), term: zs.optStr(10), name: zs.str(150), outcomes: zs.optStr(3000) }),
  },
  async ({ classId, subjectId, term, name, outcomes }, user) => {
    const [cls, sub] = await Promise.all([prisma.schoolClass.findUniqueOrThrow({ where: { id: classId } }), prisma.subject.findUniqueOrThrow({ where: { id: subjectId } })]);
    if (cls.level !== "O_LEVEL" || sub.level !== "O_LEVEL") throw new UserError("Curriculum topics are kept for O-Level (S1–S4) subjects.");
    const t = termOf(term);
    const clash = await prisma.curriculumTopic.findFirst({ where: { classId, subjectId, name: { equals: name, mode: "insensitive" } } });
    if (clash) throw new UserError(`"${clash.name}" is already a ${cls.code} ${sub.name} topic.`);
    const last = await prisma.curriculumTopic.aggregate({ where: { classId, subjectId, term: t }, _max: { order: true } });
    const row = await prisma.curriculumTopic.create({ data: { classId, subjectId, term: t, name, outcomes, order: (last._max.order ?? 0) + 1 } });
    await audit(user.id, "CREATE", "CurriculumTopic", row.id, { classId, subjectId, term: t, name });
    return { ok: true, message: `Topic "${name}" added.` };
  },
);

export const updateTopic = action(
  {
    permission: "academics.manage",
    revalidate: "/academics/topics",
    schema: z.object({ id: zs.id(), term: zs.optStr(10), name: zs.str(150), outcomes: zs.optStr(3000), order: zs.optInt() }),
  },
  async ({ id, term, name, outcomes, order }, user) => {
    const old = await prisma.curriculumTopic.findUniqueOrThrow({ where: { id } });
    const t = termOf(term);
    const clash = await prisma.curriculumTopic.findFirst({ where: { classId: old.classId, subjectId: old.subjectId, id: { not: id }, name: { equals: name, mode: "insensitive" } } });
    if (clash) throw new UserError(`"${clash.name}" is already a topic of this class and subject.`);
    await prisma.curriculumTopic.update({ where: { id }, data: { term: t, name, outcomes, ...(order !== undefined ? { order } : {}) } });
    await audit(user.id, "UPDATE", "CurriculumTopic", id, { from: { name: old.name, term: old.term }, to: { name, term: t, order } });
    return { ok: true, message: "Topic saved." };
  },
);

/** Delete a topic. Chapters that assessed it keep their name and scores (the link is cleared). */
export const deleteTopic = action(
  { permission: "academics.manage", revalidate: "/academics/topics", schema: z.object({ id: zs.id() }) },
  async ({ id }, user) => {
    const old = await prisma.curriculumTopic.findUniqueOrThrow({ where: { id }, include: { _count: { select: { activities: true } } } });
    await prisma.curriculumTopic.delete({ where: { id } });
    await audit(user.id, "DELETE", "CurriculumTopic", id, { name: old.name, classId: old.classId, subjectId: old.subjectId, chapters: old._count.activities });
    return { ok: true, message: `Topic "${old.name}" removed.` };
  },
);
