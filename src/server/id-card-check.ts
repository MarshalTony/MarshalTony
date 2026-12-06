import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { cardNeed, type CardNeed, type CardRow } from "@/lib/id-card";
import { kampalaToday } from "@/lib/register";

const cardSelect = { timesIssued: true, cancelledAt: true, cancelReason: true, validUntil: true, firstIssuedAt: true } as const;

/** Every student matching `where` with their card need (valid / never printed / replace / expired) and whether a photo exists. */
export async function studentCardStatus(where: Prisma.StudentWhereInput) {
  const today = kampalaToday();
  const rows = await prisma.student.findMany({
    where,
    select: {
      id: true, firstName: true, lastName: true, otherNames: true, admissionNo: true, photoFileId: true, signatureFileId: true, dateOfBirth: true, classId: true,
      schoolClass: { select: { code: true, order: true } }, stream: { select: { name: true } },
      idCardIssues: { select: cardSelect },
    },
    orderBy: [{ schoolClass: { order: "asc" } }, { stream: { name: "asc" } }, { lastName: "asc" }, { firstName: "asc" }],
  });
  return rows.map((s) => ({ ...s, ...cardNeed(s.idCardIssues as CardRow[], today), hasPhoto: !!s.photoFileId, hasDob: !!s.dateOfBirth }));
}

export async function staffCardStatus(where: Prisma.StaffWhereInput) {
  const today = kampalaToday();
  const rows = await prisma.staff.findMany({
    where,
    select: { id: true, firstName: true, lastName: true, staffNo: true, designation: true, photoFileId: true, department: { select: { name: true } }, idCards: { select: cardSelect } },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
  return rows.map((s) => ({ ...s, ...cardNeed(s.idCards as CardRow[], today), hasPhoto: !!s.photoFileId }));
}

/** Ids of those who need a card AND have a photo (ready to print). */
export const readyToPrint = (list: { id: string; need: CardNeed; hasPhoto: boolean }[]) => list.filter((x) => x.need !== "OK" && x.hasPhoto).map((x) => x.id);
