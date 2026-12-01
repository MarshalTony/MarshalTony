import "server-only";
import { attendanceSummaries } from "../register";
import { attendanceLine, type AttSummary } from "@/lib/register";
import React from "react";
import { prisma } from "@/lib/db";
import { Page, Text, View, Image, loadHeadSignature, type Branding } from "./pdf-kit";
import { activityAverage, bandFor, DEFAULT_ACTIVITY_BANDS, summaryRow, type Band } from "@/lib/cbc";
import { gradeFor } from "@/lib/exams/engine";
import { to80 } from "@/lib/exam-sets";
import { oLevelSetScores } from "../exams/exam-sets";
import { issueTokens, qrPng, recordIssues } from "./verify";
import { QrBlock } from "./qr-block";
import type { CardSnapshot } from "@/lib/report-verify";

/**
 * Competency-based (lower secondary) end-of-term report, laid out like the school's
 * existing card: page 1 = Activities of Integration, page 2 = end-of-term summary.
 */
const ink = "#000000";
const t = {
  page: { paddingTop: 26, paddingBottom: 26, paddingHorizontal: 30, fontSize: 9, fontFamily: "Helvetica", color: ink },
  b: { fontFamily: "Helvetica-Bold" },
  cell: { borderRightWidth: 0.6, borderBottomWidth: 0.6, borderColor: ink, padding: 3, justifyContent: "center" as const },
  row: { flexDirection: "row" as const },
  table: { borderTopWidth: 0.6, borderLeftWidth: 0.6, borderColor: ink },
};

type Ctx = {
  /** Student photos (Settings → Report card template → Show photo); null = photos switched off. */
  photos?: Map<string, Buffer> | null;
  exam: { id: string; termId: string; examType: { code: string; name: string }; term: { number: number; startDate: Date; endDate: Date; nextTermStart: Date | null; academicYearId: string; academicYear: { name: string } } };
  b: Branding;
  school: { name: string; poBox: string | null; address: string | null; phone: string | null; altPhone: string | null; website: string | null; email: string | null; altEmail: string | null; motto: string | null; reportFooter: string | null };
};

const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "—");
/** BOT → B.O.T, MOT → M.T (as the school writes them). */
const dotted = (code: string) => (code === "MOT" ? "M.T" : code === "BOT" || code === "EOT" ? code.split("").join(".") : code);
const classLabel = (code: string, stream: string) => `${code.replace(/^S(\d)$/, "S.$1")} ${stream}`;

export async function buildCbcPages(ctx: Ctx, studentIds: string[]) {
  const { exam } = ctx;
  if (!studentIds.length) return new Map<string, React.ReactElement>();
  const yearId = exam.term.academicYearId;
  const students = await prisma.student.findMany({
    where: { id: { in: studentIds } },
    include: {
      schoolClass: true, stream: true,
      enrollments: { where: { academicYearId: yearId }, include: { schoolClass: true, stream: true } },
      subjects: { where: { academicYearId: yearId }, include: { subject: true } },
      activityScores: { where: { activity: { termId: exam.termId } } },
      competencyRemarks: { where: { termId: exam.termId } },
      reportComments: { where: { examId: exam.id } },
      subjectResults: { where: { examId: exam.id } },
    },
  });
  const classIds = [...new Set(students.map((s) => s.enrollments[0]?.classId ?? s.classId))];
  const [activities, allocations, oScale, actScale] = await Promise.all([
    prisma.learningActivity.findMany({ where: { termId: exam.termId, classId: { in: classIds } }, orderBy: { order: "asc" } }),
    prisma.teacherAllocation.findMany({ where: { academicYearId: yearId }, include: { staff: true } }),
    prisma.gradingScale.findFirst({ where: { level: "O_LEVEL", appliesTo: "ALL", isDefault: true }, include: { bands: true } }),
    prisma.gradingScale.findFirst({ where: { level: "O_LEVEL", appliesTo: "ACTIVITY", isDefault: true }, include: { bands: true } }),
  ]);
  // Several exam sets switched on for a class (Examinations → Exam sets) → the exam part is their average.
  const sets = await oLevelSetScores(exam.id, exam.termId, students.map((s) => ({ id: s.id, classId: s.enrollments[0]?.classId ?? s.classId })));
  const gradeBands = (oScale?.bands ?? []).map((x) => ({ grade: x.grade, minScore: Number(x.minScore), maxScore: Number(x.maxScore), points: Number(x.points), remark: x.remark, description: x.description }));
  const idBands: Band[] = actScale ? actScale.bands.map((x) => ({ grade: x.grade, minScore: Number(x.minScore), maxScore: Number(x.maxScore), remark: x.remark, description: x.description })) : DEFAULT_ACTIVITY_BANDS;
  const { b, school } = ctx;
  const headSig = await loadHeadSignature();
  // Faint crest behind both pages (Settings → Report card template; on unless switched off).
  const tplRow = await prisma.schoolSetting.findUnique({ where: { id: 1 }, select: { reportTemplate: true } });
  const watermark = b.logo && (tplRow?.reportTemplate as { cbcWatermark?: boolean } | null)?.cbcWatermark !== false ? b.logo : null;
  const Watermark = () => watermark ? (
    <View fixed style={{ position: "absolute", top: 250, left: 117, width: 360, height: 360, opacity: 0.08 }}>
      <Image src={watermark} style={{ width: 360, height: 360, objectFit: "contain" }} />
    </View>
  ) : null;
  // Local format as printed on the school's card: +256 772 314 931 → 0772314931
  const local = (p: string) => p.replace(/\s/g, "").replace(/^\+?256/, "0");
  const phones = [school.phone, school.altPhone].filter(Boolean).map((p) => local(p!)).join("/");
  const range = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
  const emails = [school.email, school.altEmail].filter(Boolean).join("/");

  // QR verification: one token per student × exam; what is printed is recorded as the official copy.
  // Days present this term (Attendance → Take register), when "Show attendance summary" is on.
  const tplAtt = (await prisma.schoolSetting.findUnique({ where: { id: 1 }, select: { reportTemplate: true } }))?.reportTemplate as { showAttendance?: boolean } | null;
  const att = tplAtt?.showAttendance === false ? new Map<string, AttSummary>() : await attendanceSummaries(students.map((s) => s.id), exam.term.startDate, exam.term.endDate);
  const attLine = (id: string) => { const a = att.get(id); return a ? attendanceLine(a) : null; };
  const tokens = await issueTokens(exam.id, students.map((s) => s.id));
  const qrs = new Map(await Promise.all([...tokens].map(async ([sid, tok]) => [sid, await qrPng(tok)] as const)));
  const snapshots = new Map<string, CardSnapshot>();

  const pages = new Map<string, React.ReactElement>();
  for (const st of students) {
    const enr = st.enrollments[0];
    const photo = st.photoFileId && ctx.photos ? ctx.photos.get(st.photoFileId) : undefined;
    const classId = enr?.classId ?? st.classId;
    const streamId = enr?.streamId ?? st.streamId;
    const cls = enr?.schoolClass ?? st.schoolClass;
    const stream = enr?.stream ?? st.stream;
    const taken = new Map(st.subjects.map((x) => [x.subjectId, x.subject]));
    const acts = activities.filter((a) => a.classId === classId && taken.has(a.subjectId));
    const scoreOf = new Map(st.activityScores.map((x) => [x.activityId, Number(x.score)]));
    const classSets = sets.setsByClass.get(classId) ?? null;
    const setPart = (subjectId: string) => sets.partsOf(st.id, classId, subjectId);
    const inSets = classSets ? [...taken.keys()].filter((id) => setPart(id)?.parts.some((p) => p !== "NA")) : [];
    const subjectIds = [...new Set([...st.subjectResults.map((r) => r.subjectId), ...acts.map((a) => a.subjectId), ...inSets])].filter((id) => taken.has(id));
    const subjects = subjectIds.map((id) => taken.get(id)!).sort((x, y) => x.reportOrder - y.reportOrder || x.name.localeCompare(y.name));
    const teacher = (subjectId: string) => {
      const names = allocations.filter((x) => x.subjectId === subjectId && x.streamId === streamId).map((a) => `${a.staff.lastName} ${a.staff.firstName}`.toUpperCase());
      return [...new Set(names)].join(" / ");
    };
    const comment = st.reportComments[0];
    const name = [st.lastName, st.firstName, st.otherNames].filter(Boolean).join(" ").toUpperCase();

    const aoiRows = subjects.filter((sub) => acts.some((a) => a.subjectId === sub.id)).map((sub) => {
      const list = acts.filter((a) => a.subjectId === sub.id);
      const scores = list.map((a) => scoreOf.get(a.id) ?? null);
      const avg = activityAverage(scores);
      const band = bandFor(avg, idBands);
      const remark = st.competencyRemarks.find((r) => r.subjectId === sub.id)?.remark ?? "";
      return { sub, list, scores, avg, band, remark };
    });
    const summary = subjects.map((sub) => {
      const sr = st.subjectResults.find((r) => r.subjectId === sub.id);
      const hasActivities = acts.some((a) => a.subjectId === sub.id);
      const avg = activityAverage(acts.filter((a) => a.subjectId === sub.id).map((a) => scoreOf.get(a.id) ?? null));
      const multi = classSets ? setPart(sub.id) : null;
      const examPct = multi ? multi.avg : sr?.percentage != null ? Number(sr.percentage) : null;
      const row = summaryRow({ hasActivities, activityAvg: avg, eotScore: examPct, eotMax: 100 });
      return { sub, ...row, parts: multi?.parts ?? null, grade: row.total === null ? "" : gradeFor(row.total, gradeBands)?.grade ?? "" };
    });

    snapshots.set(st.id, {
      kind: "cbc",
      student: { name, admissionNo: st.admissionNo, className: classLabel(cls.code, stream.name), gender: st.gender === "MALE" ? "Male" : "Female" },
      exam: { name: exam.examType.name, term: `Term ${exam.term.number}`, year: exam.term.academicYear.name },
      columns: classSets
        ? ["Subject", "Out of 20", ...classSets.map((e) => `${dotted(e.code)}/80`), "AVG/80", "Total (100%)", "Grade"]
        : ["Subject", "Out of 20", `${exam.examType.code.length <= 4 ? exam.examType.code : "EXAM"}/80`, "Total (100%)", "Grade"],
      rows: summary.map((r) => [
        r.sub.name, String(r.out20 ?? ""),
        ...(classSets ? classSets.map((_, i) => (r.parts && r.parts[i] !== "NA" ? String(to80(r.parts[i])) : "")) : []),
        String(r.eot80 ?? ""), String(r.total ?? ""), r.grade,
      ]),
      summary: [],
    });
    const token = tokens.get(st.id)!, qr = qrs.get(st.id)!;

    const C = (w: string | number, children: React.ReactNode, extra: Record<string, unknown> = {}) => (
      <View style={[t.cell, { width: w }, extra as object] as any}><Text>{children}</Text></View>
    );

    pages.set(st.id, (
      <React.Fragment key={st.id}>
        <Page size="A4" style={t.page}>
          <Watermark />
          {/* Letterhead */}
          <View style={[t.row, { borderTopWidth: 0.6, borderLeftWidth: 0.6, borderColor: ink, paddingTop: 6 }]}>
            <View style={{ width: 95, alignItems: "center", justifyContent: "flex-start", paddingTop: 10 }}>
              {b.logo ? <Image src={b.logo} style={{ width: 85, height: 85, objectFit: "contain" }} /> : null}
            </View>
            <View style={{ flex: 1, alignItems: "center", paddingRight: ctx.photos ? 0 : 30 }}>
              <Text style={[t.b, { fontSize: 15, marginBottom: 6 }]}>{school.name.toUpperCase()}</Text>
              {school.poBox || school.address ? <Text style={[t.b, { fontSize: 11 }]}>Address: {(school.poBox || school.address)!.toUpperCase()}</Text> : null}
              {phones ? <Text style={[t.b, { fontSize: 11 }]}>TEL:{phones}.</Text> : null}
              {school.website ? <Text style={[t.b, { fontSize: 11 }]}>Website: {school.website}</Text> : null}
              {emails ? <Text style={[t.b, { fontSize: 11 }]}>Email: {emails}</Text> : null}
              {school.motto ? <Text style={{ fontSize: 8, marginTop: 3 }}>&quot;{school.motto.toUpperCase()}&quot;</Text> : null}
            </View>
            {ctx.photos ? (
              <View style={{ width: 95, alignItems: "center", justifyContent: "flex-start", paddingTop: 6, paddingRight: 6 }}>
                {photo ? <Image src={photo} style={{ width: 70, height: 84, objectFit: "cover" }} /> : null}
              </View>
            ) : null}
          </View>
          <View style={{ borderLeftWidth: 0.6, borderColor: ink, paddingTop: 8, paddingBottom: 6, alignItems: "center" }}>
            <Text style={[t.b, { fontSize: 12 }]}>STUDENT&apos;S ACADEMIC REPORT TERM {exam.term.number} {exam.term.academicYear.name}</Text>
            <Text style={{ fontSize: 11, marginTop: 6 }}>
              <Text style={t.b}>Term: </Text>{exam.term.number}  <Text style={t.b}>Class: </Text>  {classLabel(cls.code, stream.name)}          <Text style={t.b}>Gender: </Text>  {st.gender === "MALE" ? "Male" : "Female"}       <Text style={t.b}>Year: </Text>  {exam.term.academicYear.name}
            </Text>
          </View>

          {/* Student details */}
          <View style={[t.table, { marginTop: 6 }]}>
            <View style={t.row}>{C("22%", "Student Name", t.b)}{C("40%", name)}{C("17%", "Reg Number", t.b)}{C("21%", st.admissionNo.replace(/\//g, ""))}</View>
            <View style={t.row}>{C("22%", "SchoolPay Code", t.b)}{C("40%", st.schoolPayCode && st.schoolPayCode.trim() !== "0" ? st.schoolPayCode : "")}{C("17%", "LIN Number", t.b)}{C("21%", st.linNumber ?? "")}</View>
          </View>

          {/* Activities of Integration */}
          <View style={[t.table, { marginTop: 6 }]}>
            <View style={t.row}>
              {C("18%", "SUBJECT", t.b)}{C("18%", "Chapter/Theme", t.b)}{C("6%", "Score", t.b)}{C("5%", "AVG", t.b)}{C("4%", "IDF", t.b)}
              {C("12%", "Descriptor", t.b)}{C("19%", "Remark Competency", t.b)}{C("18%", "Teacher", t.b)}
            </View>
            {aoiRows.map((r) => (
              <View key={r.sub.id} style={t.row} wrap={false}>
                {C("18%", r.sub.name)}
                <View style={[t.cell, { width: "18%" }]}>{r.list.map((a, i) => <Text key={a.id}>{i + 1}.{a.title}</Text>)}</View>
                <View style={[t.cell, { width: "6%", alignItems: "center" }]}>{r.scores.map((x, i) => <Text key={i}>{x ?? ""}</Text>)}</View>
                {C("5%", r.avg ?? "", { alignItems: "center" })}
                {C("4%", r.band?.grade ?? "", { alignItems: "center" })}
                {C("12%", r.band?.remark ?? "", { alignItems: "center" })}
                {C("19%", r.remark, { alignItems: "center", textAlign: "center" })}
                {C("18%", teacher(r.sub.id), { alignItems: "center", textAlign: "center" })}
              </View>
            ))}
            {aoiRows.length === 0 && <View style={t.row}>{C("100%", "No activities of integration were recorded this term.")}</View>}
          </View>

          {/* Identifiers key */}
          <View style={[t.table, { marginTop: 14 }]} wrap={false}>
            <View style={t.row}>{C("17%", "Identifiers", t.b)}{C("20%", "Score Range", t.b)}{C("63%", "Descriptor", t.b)}</View>
            {[...idBands].sort((x, y) => y.minScore - x.minScore).map((bd) => (
              <View key={bd.grade} style={t.row}>
                {C("17%", bd.grade)}{C("20%", `${range(bd.minScore)}-${range(bd.maxScore)}`)}
                <View style={[t.cell, { width: "63%" }]}><Text><Text style={t.b}>{bd.remark}({bd.remark.charAt(0)}): </Text>{bd.description ?? ""}</Text></View>
              </View>
            ))}
            <View style={t.row}>{C("100%", "LO= Learning Outcomes", { alignItems: "center" })}</View>
          </View>
        </Page>

        <Page size="A4" style={t.page}>
          <Watermark />
          <Text style={[t.b, { fontSize: 14, textAlign: "center", textDecoration: "underline", marginBottom: classSets ? 4 : 14 }]}>Summary of {exam.examType.name} Performance, {exam.term.academicYear.name}</Text>
          {classSets ? <Text style={{ textAlign: "center", marginBottom: 10, fontSize: 9 }}>Exam score = average of {classSets.map((e) => dotted(e.code)).join(" and ")} (each out of 80)</Text> : null}
          <View style={t.table}>
            {classSets ? (
              <>
                <View style={t.row}>
                  {C(`${52 - 9 * classSets.length}%`, "SUBJECT", t.b)}{C("11%", "Out of 20", t.b)}
                  {classSets.map((e) => <React.Fragment key={e.id}>{C("9%", `${dotted(e.code)}/80`, t.b)}</React.Fragment>)}
                  {C("9%", "AVG/80", t.b)}{C("16%", "TOTAL(100%)", t.b)}{C("12%", "GRADE", t.b)}
                </View>
                {summary.map((r) => (
                  <View key={r.sub.id} style={t.row} wrap={false}>
                    {C(`${52 - 9 * classSets.length}%`, r.sub.name)}{C("11%", r.out20 ?? "")}
                    {classSets.map((e, i) => <React.Fragment key={e.id}>{C("9%", r.parts && r.parts[i] !== "NA" ? to80(r.parts[i]) : "")}</React.Fragment>)}
                    {C("9%", r.eot80 ?? "", t.b)}{C("16%", r.total ?? "")}{C("12%", r.grade)}
                  </View>
                ))}
              </>
            ) : (
              <>
                <View style={t.row}>{C("52%", "SUBJECT", t.b)}{C("11%", "Out of 20", t.b)}{C("9%", `${exam.examType.code.length <= 4 ? exam.examType.code : "EXAM"}/80`, t.b)}{C("16%", "TOTAL(100%)", t.b)}{C("12%", "GRADE", t.b)}</View>
                {summary.map((r) => (
                  <View key={r.sub.id} style={t.row} wrap={false}>
                    {C("52%", r.sub.name)}{C("11%", r.out20 ?? "")}{C("9%", r.eot80 ?? "")}{C("16%", r.total ?? "")}{C("12%", r.grade)}
                  </View>
                ))}
              </>
            )}
          </View>

          <Text style={[t.b, { marginTop: 10, marginBottom: 8 }]}>GRADING SCALE</Text>
          <View style={t.table} wrap={false}>
            <View style={t.row}>{C("7%", "GRADE", t.b)}{C("11%", "SCORE RANGE", t.b)}{C("17%", "ACHIEVEMENT LEVEL", t.b)}{C("65%", "DESCRIPTOR", t.b)}</View>
            {[...gradeBands].sort((x, y) => y.minScore - x.minScore).map((bd) => (
              <View key={bd.grade} style={t.row}>
                {C("7%", bd.grade, { alignItems: "center" })}
                {C("11%", `${bd.minScore}-${Math.floor(bd.maxScore)}`)}
                {C("17%", bd.remark.toUpperCase(), t.b)}
                {C("65%", bd.description ?? "")}
              </View>
            ))}
          </View>

          {/* Comments */}
          <View style={[t.row, { marginTop: 22, borderWidth: 0.4, borderColor: "#d0d0d0" }]} wrap={false}>
            {[["Class Teacher's Comment:", comment?.classTeacherComment], ["Head Teacher's Comment:", comment?.headteacherComment]].map(([label, text], i) => (
              <View key={i} style={{ width: "50%", padding: 8, borderLeftWidth: i ? 0.4 : 0, borderColor: "#d0d0d0" }}>
                <Text style={[t.b, { textAlign: "center", marginBottom: 8 }]}>{label}</Text>
                <Text style={{ textAlign: "center", minHeight: 14, marginBottom: 10 }}>{text ?? ""}</Text>
                {i === 1 && headSig ? (
                  <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
                    <Text>Signature: </Text>
                    <Image src={headSig} style={{ height: 34, maxWidth: 150, objectFit: "contain", marginBottom: -2 }} />
                  </View>
                ) : <Text>Signature:.........................................</Text>}
              </View>
            ))}
          </View>

          {attLine(st.id) ? <Text style={{ marginTop: 16, textAlign: "center" }}><Text style={t.b}>Attendance this term: </Text>{attLine(st.id)}</Text> : null}
          <Text style={{ marginTop: 22, textAlign: "center" }}>
            <Text style={t.b}>This Term has ended On </Text><Text style={{ fontFamily: "Helvetica-BoldOblique" }}>{iso(exam.term.endDate)}</Text>
            <Text style={t.b}> Next Term Begins On </Text><Text style={{ fontFamily: "Helvetica-BoldOblique" }}>{iso(exam.term.nextTermStart)}</Text>
          </Text>
          {school.reportFooter ? <Text style={{ marginTop: 12, textAlign: "center", color: "#d40000", fontFamily: "Helvetica-Oblique" }}>{school.reportFooter}</Text> : null}
          <View style={{ marginTop: 14 }}><QrBlock png={qr} token={token} /></View>
        </Page>
      </React.Fragment>
    ));
  }
  await recordIssues(exam.id, snapshots);
  return pages;
}
