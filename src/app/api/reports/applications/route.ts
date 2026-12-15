import { prisma } from "@/lib/db";
import { getCurrentUser, can } from "@/server/auth";
import { tableReport } from "@/server/reports/table";
import { ageOnEntry, appStatusLabel, fmtInterview, APP_STATUS } from "@/lib/applications";
import { fmtDate } from "@/lib/utils";

/** List of online applications (to phone parents, plan interviews). ?year=&status=&classId=&format=xlsx|pdf */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || !can(user, "students.manage")) return new Response("Forbidden", { status: 403 });
  const u = new URL(req.url);
  const year = Number(u.searchParams.get("year")) || new Date().getFullYear() + 1;
  const status = APP_STATUS.find((s) => s.value === u.searchParams.get("status"))?.value;
  const classId = u.searchParams.get("classId") || undefined;
  const rows = await prisma.admissionApplication.findMany({
    where: { entryYear: year, ...(status ? { status } : {}), ...(classId ? { classId } : {}) },
    include: { schoolClass: true, combination: true },
    orderBy: [{ schoolClass: { order: "asc" } }, { lastName: "asc" }, { firstName: "asc" }],
  });
  return tableReport({
    title: `Online applications ${year}${status ? ` — ${appStatusLabel(status)}` : ""}`, subtitle: `${rows.length} application(s)`, filename: `applications-${year}`, landscape: true,
    columns: [
      { key: "ref", header: "Reference", width: 14 }, { key: "name", header: "Applicant", width: 24 }, { key: "sex", header: "Sex", width: 5 }, { key: "age", header: "Age", width: 5 },
      { key: "cls", header: "Class", width: 9 }, { key: "res", header: "Day/Board", width: 9 }, { key: "home", header: "Home", width: 22 }, { key: "school", header: "Previous school", width: 22 }, { key: "agg", header: "Agg.", width: 6 },
      { key: "results", header: "Results", width: 20 }, { key: "parent", header: "Parent", width: 20 }, { key: "phone", header: "Phone", width: 14 }, { key: "status", header: "Status", width: 14 }, { key: "when", header: "Received / interview", width: 18 },
    ],
    rows: rows.map((a) => ({
      ref: a.reference, name: `${a.lastName} ${a.firstName}${a.otherNames ? ` ${a.otherNames}` : ""}`, sex: a.gender === "MALE" ? "M" : "F", age: ageOnEntry(a.dateOfBirth, a.entryYear),
      cls: `${a.schoolClass.code}${a.combination ? ` ${a.combination.code}` : ""}`, res: a.residence === "DAY" ? "Day" : "Boarding", home: [a.homeSubCounty, a.homeDistrict].filter(Boolean).join(", ") || (a.homeCountry && a.homeCountry !== "Uganda" ? a.homeCountry : ""), school: a.previousSchool, agg: a.examAggregate ?? "",
      results: a.examResults ?? "", parent: a.guardianName, phone: a.guardianPhone, status: appStatusLabel(a.status),
      when: a.status === "INVITED" && a.interviewAt ? fmtInterview(a.interviewAt) : fmtDate(a.createdAt),
    })),
  }, u.searchParams.get("format"), user);
}
