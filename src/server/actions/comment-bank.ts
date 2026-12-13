"use server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { action, zs, UserError } from "../action";
import { audit } from "../audit";
import { parseSkill, REMARK_ROLE, SKILL_ROLE, skillText } from "@/lib/generic-skills";

const ROLES = ["CLASS_TEACHER", "HEADTEACHER", "DOS"] as [string, ...string[]];
const EDITORS = ["settings.manage", "reports.comment.head", "reports.comment.dos"] as const;

export const saveCommentTemplate = action(
  {
    permission: [...EDITORS], revalidate: "/comment-bank",
    schema: z.object({ id: zs.optId(), role: z.enum(ROLES), minScore: z.coerce.number().min(0).max(100), maxScore: z.coerce.number().min(0).max(100), text: zs.str(500), isActive: zs.bool() }),
  },
  async ({ id, ...d }, user) => {
    if (d.minScore > d.maxScore) throw new UserError("The lowest score must not be above the highest score.");
    const t = id ? await prisma.commentTemplate.update({ where: { id }, data: d }) : await prisma.commentTemplate.create({ data: d });
    await audit(user.id, id ? "UPDATE" : "CREATE", "CommentTemplate", t.id, d);
    return { ok: true, message: id ? "Comment updated." : "Comment added." };
  },
);

export const deleteCommentTemplate = action(
  { permission: [...EDITORS], revalidate: "/comment-bank", schema: z.object({ id: zs.id() }) },
  async ({ id }, user) => {
    const t = await prisma.commentTemplate.delete({ where: { id } });
    await audit(user.id, "DELETE", "CommentTemplate", id, { role: t.role, text: t.text });
    return { ok: true, message: t.role === SKILL_ROLE ? "Skill removed." : t.role === REMARK_ROLE ? "Remark removed." : "Comment removed." };
  },
);

/** A generic skill (Comment Bank → Generic skills): name + short description, offered in the competency-remark picker. */
export const saveSkill = action(
  {
    permission: [...EDITORS], revalidate: "/comment-bank",
    schema: z.object({ id: zs.optId(), name: zs.str(60), description: zs.optStr(200), isActive: zs.bool() }),
  },
  async ({ id, name, description, isActive }, user) => {
    const text = skillText(name, description ?? "");
    const others = await prisma.commentTemplate.findMany({ where: { role: SKILL_ROLE, ...(id ? { id: { not: id } } : {}) }, select: { text: true } });
    if (others.some((o) => parseSkill(o.text).name.toLowerCase() === name.toLowerCase())) throw new UserError(`"${name}" is already in the list.`);
    const d = { role: SKILL_ROLE, minScore: 0, maxScore: 100, text, isActive };
    const t = id ? await prisma.commentTemplate.update({ where: { id, role: SKILL_ROLE }, data: d }) : await prisma.commentTemplate.create({ data: d });
    await audit(user.id, id ? "UPDATE" : "CREATE", "CommentTemplate", t.id, d);
    return { ok: true, message: id ? "Skill updated." : "Skill added." };
  },
);

/** A ready-made competency remark (Comment Bank → Competency remarks) teachers pick on Activity scores. */
export const saveRemarkPhrase = action(
  {
    permission: [...EDITORS], revalidate: "/comment-bank",
    schema: z.object({ id: zs.optId(), text: zs.str(150), isActive: zs.bool() }),
  },
  async ({ id, text, isActive }, user) => {
    const others = await prisma.commentTemplate.findMany({ where: { role: REMARK_ROLE, ...(id ? { id: { not: id } } : {}) }, select: { text: true } });
    const key = (x: string) => x.trim().replace(/[.;,\s]+$/, "").toLowerCase();
    if (others.some((o) => key(o.text) === key(text))) throw new UserError("That remark is already in the list.");
    const d = { role: REMARK_ROLE, minScore: 0, maxScore: 100, text, isActive };
    const t = id ? await prisma.commentTemplate.update({ where: { id, role: REMARK_ROLE }, data: d }) : await prisma.commentTemplate.create({ data: d });
    await audit(user.id, id ? "UPDATE" : "CREATE", "CommentTemplate", t.id, d);
    return { ok: true, message: id ? "Remark updated." : "Remark added." };
  },
);
