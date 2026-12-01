import React from "react";
import { getCurrentUser } from "@/server/auth";
import { loadBranding, renderPdf } from "@/server/reports/pdf-kit";
import { GuidesDocument } from "@/server/reports/guides";
import { GUIDES, guideByKey, guidesForRoles } from "@/lib/guides";
import { pdfResponse } from "@/server/http";
import { getSchool } from "@/server/school";
import { siteUrl } from "@/server/reports/verify";
import { brandScale } from "@/lib/theme";

/** Printable one-page guides. ?role=<key> for one, ?role=all for every guide, none = the guides for your roles. Any signed-in staff. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || !user.roles.some((r) => r !== "PARENT" && r !== "STUDENT")) return new Response("Sign in first.", { status: 401 });
  const role = new URL(req.url).searchParams.get("role");
  const guides = role === "all" ? GUIDES : role ? [guideByKey(role)].filter((g) => !!g) : guidesForRoles(user.roles);
  if (!guides.length) return new Response("No guide for that role.", { status: 404 });
  const [b, school] = await Promise.all([loadBranding(), getSchool()]);
  const support = school.supportPhone ? `${school.supportName ?? "the system administrator"} on ${school.supportPhone}` : null;
  const url = siteUrl().replace(/^https?:\/\//, "");
  const buf = await renderPdf(<GuidesDocument b={b} guides={guides} colour={brandScale(school.themeColor)[700]} url={url} support={support} />);
  return pdfResponse(buf, `guide-${role ?? "mine"}.pdf`);
}
