import React from "react";
import { ImageResponse } from "next/og";
import { getCurrentUser, can } from "@/server/auth";
import { renderPdf } from "@/server/reports/pdf-kit";
import { posterData, posterFonts, PosterImage, PosterDocument } from "@/server/reports/application-poster";
import { pdfResponse } from "@/server/http";
import { audit } from "@/server/audit";

export const runtime = "nodejs";

/** Admissions poster with a QR code to /apply. ?format=png (1080×1350, WhatsApp/Facebook) | pdf (A4, printing). students.manage. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || !can(user, "students.manage")) return new Response("Forbidden", { status: 403 });
  const format = new URL(req.url).searchParams.get("format") === "pdf" ? "pdf" : "png";
  const p = await posterData();
  await audit(user.id, "PRINT_POSTER", "AdmissionApplication", null, { format, year: p.year });
  const file = `admissions-poster-${p.year}`;
  if (format === "pdf") return pdfResponse(await renderPdf(<PosterDocument p={p} />), `${file}.pdf`);
  const img = new ImageResponse(<PosterImage p={p} />, { width: 1080, height: 1350, fonts: await posterFonts() });
  const buf = Buffer.from(await img.arrayBuffer());
  return new Response(buf, { headers: { "Content-Type": "image/png", "Content-Disposition": `attachment; filename="${file}.png"`, "Cache-Control": "no-store" } });
}
