import React from "react";
import { prisma } from "@/lib/db";
import { getCurrentUser, can } from "@/server/auth";
import { loadBranding, loadHeadSignature, renderPdf } from "@/server/reports/pdf-kit";
import { photoBuffers } from "@/server/reports/photos";
import { StaffIdCardsDocument, type IdStaff } from "@/server/reports/staff-id-cards";
import { issueStaffIdTokens, qrPng, recordStaffIdIssues } from "@/server/reports/verify";
import { pdfResponse } from "@/server/http";
import { getSchool } from "@/server/school";
import { audit } from "@/server/audit";
import { brandScale } from "@/lib/theme";
import { staffCardValidUntil } from "@/lib/id-card";
import { readyToPrint, staffCardStatus } from "@/server/id-card-check";

/**
 * Staff ID cards (same design and printing options as student cards). ?staffId=… for one person, otherwise the Staff
 * list filters (q, departmentId, status — default ACTIVE); ?layout=card (default) | sheet; ?sides=both | front | back.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || !can(user, "staff.manage")) return new Response("Staff ID cards are issued by the office (needs permission to manage staff).", { status: 403 });
  const p = Object.fromEntries(new URL(req.url).searchParams);
  const sides = (["front", "back"] as const).find((s) => s === p.sides) ?? "both";
  const layout = p.layout === "sheet" ? "sheet" : "card";
  const baseWhere = p.staffId ? { id: p.staffId } : {
    AND: [
      p.q ? { OR: [{ firstName: { contains: p.q, mode: "insensitive" as const } }, { lastName: { contains: p.q, mode: "insensitive" as const } }, { staffNo: { contains: p.q, mode: "insensitive" as const } }] } : {},
      p.departmentId ? { departmentId: p.departmentId } : {},
      { status: p.status ?? "ACTIVE" },
    ],
  };
  // need=1 (ID card check page): only staff who still need a card and already have a photo.
  const where = p.need === "1" ? { id: { in: readyToPrint(await staffCardStatus(baseWhere)) } } : baseWhere;
  const staff = await prisma.staff.findMany({ where, include: { department: true }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] });
  if (!staff.length) return new Response(p.need === "1" ? "No staff member needs a card that can be printed now (all have valid cards, or the photo is missing)." : "No staff match these filters.", { status: 404 });
  if (staff.length > 400) return new Response(`Too many staff (${staff.length}) for one PDF — filter first.`, { status: 400 });
  const [b, photos, school, headSig, tokens] = await Promise.all([
    loadBranding(), photoBuffers(staff.map((s) => s.photoFileId), { maxPx: 400 }), getSchool(), loadHeadSignature(),
    issueStaffIdTokens(staff.map((s) => ({ id: s.id, validUntil: staffCardValidUntil(new Date()) }))),
  ]);
  const qrs = new Map(await Promise.all([...tokens].map(async ([id, c]) => [id, await qrPng(c.token)] as const)));
  const list: IdStaff[] = staff.map((s) => ({
    id: s.id, firstName: s.firstName, lastName: s.lastName, otherNames: s.otherNames, staffNo: s.staffNo, gender: s.gender,
    designation: s.designation, department: s.department?.name ?? null, phone: s.phone,
    photo: s.photoFileId ? photos.get(s.photoFileId) : undefined,
    issuedAt: tokens.get(s.id)!.issuedAt, validUntil: tokens.get(s.id)!.validUntil, qr: qrs.get(s.id),
  }));
  const buf = await renderPdf(<StaffIdCardsDocument staff={list} b={b} band={brandScale(school.themeColor)[800]} school={school} headSig={headSig} sides={sides} layout={layout} />);
  if (sides !== "front") await recordStaffIdIssues(list.map((s) => s.id));
  await audit(user.id, "PRINT_STAFF_ID_CARDS", "Staff", p.staffId ?? null, { count: list.length, sides, layout });
  return pdfResponse(buf, "staff-id-cards.pdf");
}
