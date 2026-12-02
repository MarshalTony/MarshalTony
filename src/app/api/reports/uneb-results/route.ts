import { prisma } from "@/lib/db";
import { getCurrentUser, can } from "@/server/auth";
import { tableReport } from "@/server/reports/table";
import { studentName } from "@/lib/utils";

/** UNEB results list: every candidate with their grades per subject (and result / points). ?level=UCE|UACE&year=&format=xlsx|pdf */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || !can(user, "uneb.manage")) return new Response("Forbidden", { status: 403 });
  const u = new URL(req.url);
  const level = u.searchParams.get("level") === "UACE" ? "UACE" : "UCE";
  const year = Number(u.searchParams.get("year")) || new Date().getFullYear();
  const list = await prisma.unebCandidate.findMany({
    where: { examLevel: level, year, status: { not: "WITHDRAWN" } },
    include: { student: { select: { firstName: true, lastName: true, otherNames: true, admissionNo: true, gender: true } }, subjects: { include: { subject: { select: { code: true, shortName: true, name: true, reportOrder: true } } } } },
    orderBy: level === "UACE" ? [{ totalPoints: { sort: "desc", nulls: "last" } }, { student: { lastName: "asc" } }] : [{ result: { sort: "asc", nulls: "last" } }, { student: { lastName: "asc" } }],
  });
  const subjects = [...new Map(list.flatMap((c) => c.subjects.map((e) => [e.subject.code, e.subject] as const))).values()].sort((a, b) => a.reportOrder - b.reportOrder || a.name.localeCompare(b.name));
  return tableReport({
    title: `UNEB ${level} ${year} results`, subtitle: `${list.length} candidate(s)`, filename: `uneb-${level}-${year}-results`, landscape: true,
    columns: [
      { key: "no", header: "No.", width: 4 }, { key: "index", header: "Index", width: 12 }, { key: "name", header: "Candidate", width: 22 }, { key: "sex", header: "Sex", width: 4 },
      ...subjects.map((s) => ({ key: `s_${s.code}`, header: s.shortName ?? s.code, width: 6 })),
      { key: "res", header: level === "UACE" ? "Points" : "Result", width: 12 },
    ],
    rows: list.map((c, i) => ({
      no: i + 1, index: c.candidateNo ?? "", name: studentName(c.student), sex: c.student.gender === "MALE" ? "M" : "F",
      ...Object.fromEntries(c.subjects.map((e) => [`s_${e.subject.code}`, e.grade ?? ""])),
      res: level === "UACE" ? c.totalPoints ?? "" : c.result ?? "",
    })),
  }, u.searchParams.get("format"), user);
}
