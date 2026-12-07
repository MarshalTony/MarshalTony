import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { UserError } from "./action";
import { audit } from "./audit";

/** The "main parent" everywhere (report cards to parents, contacts grid): the primary one, else the first added. */
export const MAIN_PARENT_ORDER = [{ isPrimary: "desc" as const }, { guardian: { createdAt: "asc" as const } }];

export type ContactRow = {
  studentId: string; admissionNo: string; name: string;
  guardianId: string | null; fullName: string; relationship: string; phone: string; email: string;
  /** Other learners sharing this parent (siblings) — editing the parent changes it for them too. */
  shared: number;
};

/** Active learners of a class (or stream) with their main parent. */
export async function parentContactRows(where: { classId: string; streamId?: string | null }): Promise<ContactRow[]> {
  const students = await prisma.student.findMany({
    where: { classId: where.classId, status: "ACTIVE", ...(where.streamId ? { streamId: where.streamId } : {}) },
    select: {
      id: true, admissionNo: true, firstName: true, lastName: true, otherNames: true,
      guardians: { orderBy: MAIN_PARENT_ORDER, take: 1, select: { relationship: true, guardian: { select: { id: true, fullName: true, phone: true, email: true, _count: { select: { students: true } } } } } },
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
  return students.map((s) => {
    const l = s.guardians[0];
    return {
      studentId: s.id, admissionNo: s.admissionNo, name: [s.lastName, s.firstName, s.otherNames].filter(Boolean).join(" "),
      guardianId: l?.guardian.id ?? null, fullName: l?.guardian.fullName ?? "", relationship: l?.relationship ?? "",
      phone: l?.guardian.phone ?? "", email: l?.guardian.email ?? "", shared: l ? l.guardian._count.students - 1 : 0,
    };
  });
}

const PHONE = /^\+?[0-9 ()-]{9,20}$/;
export const contactRowSchema = z.object({
  studentId: z.string().min(1).max(40),
  guardianId: z.string().max(40).nullable(),
  fullName: z.string().trim().max(120),
  relationship: z.string().trim().max(30),
  phone: z.string().trim().max(20),
  email: z.string().trim().toLowerCase().max(120),
});
export type ContactInput = z.infer<typeof contactRowSchema>;

/**
 * Saves the changed rows of the Parent contacts grid. An existing main parent is updated (name, phone, email, relationship);
 * a learner without a parent gets one (an existing parent with the same name + phone is reused) as primary contact.
 */
export async function saveParentContacts(input: ContactInput[], userId: string) {
  const rows = input.map((r) => contactRowSchema.parse(r));
  // Check everything before saving anything.
  const byGuardian = new Map<string, ContactInput>();
  for (const r of rows) {
    const who = r.fullName || "a parent";
    if (!r.fullName && !r.phone && !r.email && !r.guardianId) continue;
    if (!r.fullName) throw new UserError(`Type the parent's name (row with phone ${r.phone || r.email}).`);
    if (!r.phone) throw new UserError(`${who}: the phone number is required.`);
    if (!PHONE.test(r.phone)) throw new UserError(`${who}: "${r.phone}" is not a phone number.`);
    if (r.email && !z.string().email().safeParse(r.email).success) throw new UserError(`${who}: "${r.email}" is not an email address.`);
    if (r.guardianId) {
      const o = byGuardian.get(r.guardianId);
      if (o && (o.fullName !== r.fullName || o.phone !== r.phone || o.email !== r.email))
        throw new UserError(`${r.fullName} is the parent of two learners in this list and was changed differently on each row. Make both rows the same.`);
      byGuardian.set(r.guardianId, r);
    }
  }
  return prisma.$transaction(async (tx) => {
    let updated = 0, added = 0;
    for (const r of rows) {
      if (r.guardianId) {
        const link = await tx.studentGuardian.findUnique({ where: { studentId_guardianId: { studentId: r.studentId, guardianId: r.guardianId } }, include: { guardian: true } });
        if (!link) throw new UserError("A parent in the list has changed since the page opened. Reload the page.");
        const g = link.guardian;
        const data = { fullName: r.fullName, phone: r.phone, email: r.email || null };
        const changed = (Object.keys(data) as (keyof typeof data)[]).filter((k) => (g[k] ?? "") !== (data[k] ?? ""));
        if (changed.length) {
          await tx.guardian.update({ where: { id: g.id }, data });
          await audit(userId, "UPDATE", "Guardian", g.id, { changed, via: "parent contacts", studentId: r.studentId }, tx);
        }
        if (r.relationship && r.relationship !== link.relationship)
          await tx.studentGuardian.update({ where: { studentId_guardianId: { studentId: r.studentId, guardianId: g.id } }, data: { relationship: r.relationship } });
        if (changed.length || (r.relationship && r.relationship !== link.relationship)) updated++;
      } else if (r.fullName) {
        const g = (await tx.guardian.findFirst({ where: { phone: r.phone, fullName: { equals: r.fullName, mode: "insensitive" } } }))
          ?? (await tx.guardian.create({ data: { fullName: r.fullName, phone: r.phone, email: r.email || null } }));
        if (r.email && !g.email) await tx.guardian.update({ where: { id: g.id }, data: { email: r.email } });
        await tx.studentGuardian.updateMany({ where: { studentId: r.studentId }, data: { isPrimary: false } });
        await tx.studentGuardian.upsert({
          where: { studentId_guardianId: { studentId: r.studentId, guardianId: g.id } },
          update: { isPrimary: true, relationship: r.relationship || "Parent" },
          create: { studentId: r.studentId, guardianId: g.id, relationship: r.relationship || "Parent", isPrimary: true },
        });
        await audit(userId, "CREATE", "Guardian", g.id, { via: "parent contacts", studentId: r.studentId }, tx);
        added++;
      }
    }
    return { updated, added };
  });
}
