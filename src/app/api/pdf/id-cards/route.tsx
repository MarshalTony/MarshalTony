import React from "react";
import { prisma } from "@/lib/db";
import { getCurrentUser, can } from "@/server/auth";
import { loadBranding, loadHeadSignature, renderPdf } from "@/server/reports/pdf-kit";
import { issueIdTokens, qrPng, recordIdIssues } from "@/server/reports/verify";
import { photoBuffers } from "@/server/reports/photos";
import { IdCardsDocument, type IdStudent } from "@/server/reports/id-cards";
import { pdfResponse } from "@/server/http";
import { getSchool } from "@/server/school";
import { readStoredFile } from "@/server/storage";
import { brandScale } from "@/lib/theme";
import { studentWhere } from "@/server/queries/students";
import { audit } from "@/server/audit";

/**
 * Student ID cards. ?layout=card (default: each page exactly 85.6 × 54 mm — front, then back, then the next student —
 * for printing at actual size or on a card printer) | sheet (8 per A4 with cut marks). ?studentId=… for one student, otherwise the same filters as the
 * Students list (classId, streamId, gender, residence…); ?sides=both (default: fronts then mirrored backs for double-sided
 * printing) | front | back. Issued by the office (students.manage): the back shows a parent's phone number.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || !can(user, "students.manage")) return new Response("ID cards are issued by the school office (needs permission to manage students).", { status: 403 });
  const url = new URL(req.url);
  const params = Object.fromEntries(url.searchParams);
  const sides = (["front", "back"] as const).find((s) => s === params.sides) ?? "both";
  const layout = params.layout === "sheet" ? "sheet" : "card";
  const where = params.studentId ? { id: params.studentId } : studentWhere(params);
  const total = await prisma.student.count({ where });
  if (total === 0) return new Response("No students match these filters.", { status: 404 });
  if (total > 600) return new Response(`Too many students (${total}) for one PDF — choose a class or stream first (maximum 600).`, { status: 400 });
  const students = await prisma.student.findMany({
    where,
    include: {
      schoolClass: true, stream: true,
      guardians: { include: { guardian: true }, orderBy: { isPrimary: "desc" } },
    },
    orderBy: [{ schoolClass: { order: "asc" } }, { stream: { name: "asc" } }, { lastName: "asc" }, { firstName: "asc" }],
  });
  const [b, photos, year, school, headSig, tokens] = await Promise.all([
    loadBranding(), photoBuffers(students.map((s) => s.photoFileId), { maxPx: 400 }),
    prisma.academicYear.findFirst({ where: { isCurrent: true } }), getSchool(), loadHeadSignature(),
    issueIdTokens(students.map((s) => s.id)),
  ]);
  // Students' own signatures are stored as transparent PNGs; keep them as they are (no shrinking to JPEG).
  const sigFiles = await prisma.storedFile.findMany({ where: { id: { in: students.map((s) => s.signatureFileId).filter((x): x is string => !!x) } } });
  const sigs = new Map(await Promise.all(sigFiles.map(async (f) => [f.id, await readStoredFile(f.key, f.data)] as const)));
  const qrs = new Map(await Promise.all([...tokens].map(async ([sid, tok]) => [sid, await qrPng(tok)] as const)));
  const list: IdStudent[] = students.map((st) => {
    const g = st.guardians[0];
    return {
      ...st, photo: st.photoFileId ? photos.get(st.photoFileId) : undefined,
      className: st.schoolClass.name, streamName: st.stream.name,
      guardian: g ? { name: g.guardian.fullName, relationship: g.relationship, phone: g.guardian.phone } : null,
      qr: qrs.get(st.id), token: tokens.get(st.id),
      signature: st.signatureFileId ? sigs.get(st.signatureFileId) : undefined,
    };
  });
  const validUntil = year ? `${String(year.endDate.getUTCDate()).padStart(2, "0")}/${String(year.endDate.getUTCMonth() + 1).padStart(2, "0")}/${year.endDate.getUTCFullYear()}` : "—";
  const band = brandScale(school.themeColor)[800];
  const buf = await renderPdf(
    <IdCardsDocument students={list} b={b} band={band} yearName={year?.name ?? null} validUntil={validUntil} school={school} sides={sides} headSig={headSig} layout={layout} />,
  );
  if (sides !== "front") await recordIdIssues(list.map((s) => s.id));
  await audit(user.id, "PRINT_ID_CARDS", "Student", params.studentId ?? null, { count: list.length, sides, layout });
  return pdfResponse(buf, "id-cards.pdf");
}
