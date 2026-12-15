import "server-only";
import React from "react";
import { prisma } from "@/lib/db";
import { Document, Page, Text, View, Image, Footer, Letterhead, loadBranding, brandingForManyPages, loadHeadSignature, renderPdf, s, C } from "./pdf-kit";
import { photoBuffers } from "./photos";
import { issueTokens, qrPng, recordIssues } from "./verify";
import { QrBlock } from "./qr-block";
import type { CardSnapshot } from "@/lib/report-verify";
import { loadRule, loadScales } from "../exams/results";
import { buildCbcPages } from "./report-card-cbc";
import { buildALevelPages } from "./report-card-alevel";
import { fmtDate, ordinal, studentName } from "@/lib/utils";

export async function renderReportCards(examId: string, studentIds: string[], generatedBy: string) {
  const exam = await prisma.exam.findUniqueOrThrow({ where: { id: examId }, include: { examType: true, term: { include: { academicYear: true } } } });
  const [b, school] = await Promise.all([loadBranding().then((x) => brandingForManyPages(x)), prisma.schoolSetting.findUnique({ where: { id: 1 } })]);
  const tpl = { showPhoto: true, showSubjectPositions: true, showStreamPosition: true, showClassPosition: true, showAttendance: true, showGradingKey: true, classTeacherLabel: "Class Teacher", dosLabel: "Director of Studies", headLabel: "Headteacher", ...((school?.reportTemplate as object) ?? {}) } as Record<string, any>;
  const results = await prisma.examResult.findMany({
    where: { examId, studentId: { in: studentIds } },
    include: {
      student: { include: { schoolClass: true, stream: { include: { classTeacher: true } }, combination: true, reportComments: { where: { examId } } } },
    },
    orderBy: [{ student: { stream: { name: "asc" } } }, { streamPosition: { sort: "asc", nulls: "last" } }],
  });
  const subjectResults = await prisma.subjectResult.findMany({ where: { examId, studentId: { in: studentIds } }, include: { subject: true }, orderBy: [{ subject: { reportOrder: "asc" } }, { subject: { name: "asc" } }] });
  const maxBy = new Map((await prisma.examSubject.findMany({ where: { examId } })).map((e) => [`${e.classId}:${e.subjectId}`, Number(e.maxMarks)]));
  const att = await prisma.studentAttendance.groupBy({
    by: ["studentId", "status"], where: { studentId: { in: studentIds }, date: { gte: exam.term.startDate, lte: exam.term.endDate } }, _count: true,
  });
  const photos = tpl.showPhoto ? await photoBuffers(results.map((r) => r.student.photoFileId), { maxPx: 300 }) : new Map();
  const levels = [...new Set(results.map((r) => r.student.schoolClass.level))];
  const rules = Object.fromEntries(await Promise.all(levels.map(async (l) => [l, await loadRule(l)] as const)));
  const scales = Object.fromEntries(await Promise.all(levels.map(async (l) => [l, await loadScales(l)] as const)));

  // S1–S4 reports use the competency-based layout for every exam (unless switched off in Settings):
  // Activities of Integration, then the summary = activities out of 20 + this exam out of 80.
  const cbcIds = tpl.cbcOLevel !== false
    ? results.filter((r) => r.student.schoolClass.level === "O_LEVEL").map((r) => r.studentId)
    : [];
  const cbcPages = school && cbcIds.length ? await buildCbcPages({ exam, b, school, photos: tpl.showPhoto ? photos : null }, cbcIds) : new Map<string, React.ReactElement>();
  // S5–S6 reports use the school's A-Level format: papers P/1, P/2 with the term's exams, paper grades and points.
  const aIds = tpl.aLevelPapers !== false && !exam.isComposite
    ? results.filter((r) => r.student.schoolClass.level === "A_LEVEL").map((r) => r.studentId)
    : [];
  const aPages = school && aIds.length ? await buildALevelPages({ exam, b, school, photos }, aIds) : new Map<string, React.ReactElement>();

  // QR verification for cards in the general layout (the S1–S4 and S5–S6 layouts issue their own).
  const plainIds = results.map((r) => r.studentId).filter((id) => !cbcPages.has(id) && !aPages.has(id));
  const tokens = await issueTokens(exam.id, plainIds);
  const qrs = new Map(await Promise.all([...tokens].map(async ([sid, tok]) => [sid, await qrPng(tok)] as const)));
  const snapshots = new Map<string, CardSnapshot>();
  const headSig = await loadHeadSignature();
  const headLabelText = tpl.headLabel + (school?.headteacherName ? ` (${school.headteacherName})` : "");
  const cell = (w: string, extra: object = {}) => ({ width: w, padding: 3, fontSize: 8, borderBottomWidth: 0.5, borderBottomColor: C.line, ...extra });
  const doc = (
    <Document title={`Report cards — ${exam.name}`} author={b.name}>
      {results.map((r) => {
        if (cbcPages.has(r.studentId)) return cbcPages.get(r.studentId)!;
        if (aPages.has(r.studentId)) return aPages.get(r.studentId)!;
        const st = r.student;
        const subs = subjectResults.filter((x) => x.studentId === r.studentId);
        const rule = rules[st.schoolClass.level];
        const comments = st.reportComments[0];
        const a = (k: string) => att.find((x) => x.studentId === r.studentId && x.status === k)?._count ?? 0;
        const photo = st.photoFileId ? photos.get(st.photoFileId) : undefined;
        const usePoints = rule.rankingBasis === "POINTS" || rule.rankingBasis === "AGGREGATE";
        snapshots.set(r.studentId, {
          kind: "standard",
          student: { name: studentName(st), admissionNo: st.admissionNo, className: `${st.schoolClass.name} ${st.stream.name}`, gender: st.gender === "MALE" ? "Male" : "Female" },
          exam: { name: exam.name, term: exam.term.name, year: exam.term.academicYear.name },
          columns: ["Subject", "%", "Grade"],
          rows: subs.map((x) => [x.subject.name, x.percentage !== null ? Number(x.percentage).toFixed(0) : "—", x.grade ?? "—"]),
          summary: [
            { label: "Average", value: `${Number(r.average).toFixed(1)}%` },
            ...(r.division ? [{ label: "Division", value: r.division }] : []),
            ...(tpl.showClassPosition && r.classPosition ? [{ label: "Class position", value: `${ordinal(r.classPosition)} of ${r.classSize}` }] : []),
          ],
        });
        return (
          <Page key={r.id} size="A4" style={s.page}>
            <Letterhead b={b} />
            <Text style={[s.title, { fontSize: 13 }]}>STUDENT REPORT CARD</Text>
            <Text style={[s.small, { textAlign: "center", marginBottom: 8 }]}>{exam.name} · {exam.term.name} {exam.term.academicYear.name}</Text>
            <View style={[s.row, { marginBottom: 8 }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text><Text style={s.bold}>Name: </Text>{studentName(st)}</Text>
                <Text><Text style={s.bold}>Admission No: </Text>{st.admissionNo}</Text>
                <Text><Text style={s.bold}>Class: </Text>{st.schoolClass.name} {st.stream.name}{st.combination ? ` (${st.combination.code})` : ""}</Text>
                <Text><Text style={s.bold}>Sex: </Text>{st.gender === "MALE" ? "Male" : "Female"}   <Text style={s.bold}>Status: </Text>{st.residence === "DAY" ? "Day" : "Boarding"}</Text>
                <Text><Text style={s.bold}>Examination: </Text>{exam.examType.name}</Text>
              </View>
              {tpl.showPhoto && (
                <View style={{ width: 70, height: 84, borderWidth: 0.5, borderColor: C.line, alignItems: "center", justifyContent: "center" }}>
                  {photo ? <Image src={photo} style={{ width: 69, height: 83, objectFit: "cover" }} /> : <Text style={s.small}>Photo</Text>}
                </View>
              )}
            </View>
            <View style={s.row}>
              <Text style={[s.th, { width: "30%" }]}>SUBJECT</Text>
              <Text style={[s.th, { width: "12%", textAlign: "center" }]}>MARK</Text>
              <Text style={[s.th, { width: "10%", textAlign: "center" }]}>%</Text>
              <Text style={[s.th, { width: "9%", textAlign: "center" }]}>GRADE</Text>
              {usePoints && <Text style={[s.th, { width: "8%", textAlign: "center" }]}>PTS</Text>}
              {tpl.showSubjectPositions && <Text style={[s.th, { width: "10%", textAlign: "center" }]}>POS.</Text>}
              <Text style={[s.th, { flex: 1 }]}>REMARK</Text>
            </View>
            {subs.map((x, i) => {
              const max = maxBy.get(`${st.classId}:${x.subjectId}`) ?? 100;
              return (
                <View key={x.id} style={[s.row, { backgroundColor: i % 2 ? C.light : "white" }]}>
                  <Text style={cell("30%")}>{x.subject.name}</Text>
                  <Text style={cell("12%", { textAlign: "center" })}>{x.score !== null && !exam.isComposite ? `${Number(x.score)}/${max}` : x.status === "PRESENT" ? "" : x.status}</Text>
                  <Text style={cell("10%", { textAlign: "center" })}>{x.percentage !== null ? Number(x.percentage).toFixed(0) : "—"}</Text>
                  <Text style={cell("9%", { textAlign: "center", fontFamily: "Helvetica-Bold" })}>{x.grade ?? "—"}</Text>
                  {usePoints && <Text style={cell("8%", { textAlign: "center" })}>{x.points !== null ? Number(x.points) : ""}</Text>}
                  {tpl.showSubjectPositions && <Text style={cell("10%", { textAlign: "center" })}>{x.subjectPosition ? `${x.subjectPosition}/${x.subjectSize}` : "—"}</Text>}
                  <Text style={[cell("0%"), { flex: 1 }]}>{x.remark ?? ""}</Text>
                </View>
              );
            })}
            <View style={[s.row, { marginTop: 8, gap: 6, flexWrap: "wrap" }]}>
              {[
                ["Total marks", String(Number(r.total))],
                ["Average", `${Number(r.average).toFixed(1)}%`],
                ...(rule.rankingBasis === "AGGREGATE" ? [["Aggregate", r.aggregate === null ? "—" : String(r.aggregate)]] : usePoints ? [["Points", String(Number(r.points ?? 0))]] : []),
                ...(r.division ? [["Division", r.division]] : []),
                ...(tpl.showClassPosition ? [["Class position", r.classPosition ? `${ordinal(r.classPosition)} of ${r.classSize}` : "Not ranked"]] : []),
                ...(tpl.showStreamPosition ? [["Stream position", r.streamPosition ? `${ordinal(r.streamPosition)} of ${r.streamSize}` : "Not ranked"]] : []),
              ].map(([k, v]) => (
                <View key={k} style={{ borderWidth: 0.5, borderColor: C.blue, borderRadius: 3, padding: 4, minWidth: 80 }}>
                  <Text style={s.small}>{k}</Text><Text style={[s.bold, { fontSize: 10 }]}>{v}</Text>
                </View>
              ))}
            </View>
            {tpl.showAttendance && (
              <Text style={{ marginTop: 8 }}><Text style={s.bold}>Attendance this term: </Text>Present {a("PRESENT")} · Late {a("LATE")} · Absent {a("ABSENT")} · Excused {a("EXCUSED")}</Text>
            )}
            {comments?.conduct ? <Text style={{ marginTop: 3 }}><Text style={s.bold}>Conduct: </Text>{comments.conduct}</Text> : null}
            <View style={{ marginTop: 8, gap: 6 }}>
              {[
                [tpl.classTeacherLabel + (st.stream.classTeacher ? ` (${st.stream.classTeacher.firstName} ${st.stream.classTeacher.lastName})` : ""), comments?.classTeacherComment],
                [tpl.dosLabel, comments?.dosComment],
                [tpl.headLabel + (school?.headteacherName ? ` (${school.headteacherName})` : ""), comments?.headteacherComment],
              ].map(([label, text]) => (
                <View key={label as string} style={{ borderBottomWidth: 0.5, borderBottomColor: C.line, paddingBottom: 4 }}>
                  <Text style={s.bold}>{label}&apos;s comment:</Text>
                  <Text style={{ minHeight: 14 }}>{text || " "}</Text>
                  {label === headLabelText && headSig ? (
                    <View style={{ flexDirection: "row", justifyContent: "flex-end", alignItems: "flex-end" }}>
                      <Text style={s.small}>Signature: </Text>
                      <Image src={headSig} style={{ height: 28, maxWidth: 130, objectFit: "contain" }} />
                    </View>
                  ) : <Text style={[s.small, { textAlign: "right" }]}>Signature: ____________________</Text>}
                </View>
              ))}
            </View>
            <Text style={{ marginTop: 8 }}>
              <Text style={s.bold}>Term closes: </Text>{fmtDate(exam.term.endDate)}    <Text style={s.bold}>Next term begins: </Text>{fmtDate(exam.term.nextTermStart)}
            </Text>
            {tpl.showGradingKey && (
              <View style={{ marginTop: 8 }}>
                <Text style={[s.small, s.bold]}>Grading key</Text>
                {scales[st.schoolClass.level].map((sc, i) => (
                  <Text key={i} style={s.small}>
                    {sc.appliesTo !== "ALL" ? `${sc.appliesTo.toLowerCase()}: ` : ""}
                    {[...sc.bands].sort((x, y) => y.minScore - x.minScore).map((bd) => `${bd.grade} ${bd.minScore}–${Math.floor(bd.maxScore)}`).join(" · ")}
                  </Text>
                ))}
              </View>
            )}
            {b.footer ? <Text style={[s.small, { marginTop: 6, textAlign: "center", fontFamily: "Helvetica-Oblique" }]}>{b.footer}</Text> : null}
            {tokens.get(r.studentId) ? <View style={{ marginTop: 8 }}><QrBlock png={qrs.get(r.studentId)!} token={tokens.get(r.studentId)!} /></View> : null}
            <Footer by={generatedBy} pages={false} />
          </Page>
        );
      })}
    </Document>
  );
  const buffer = await renderPdf(doc);
  await recordIssues(exam.id, snapshots);
  return { buffer, count: results.length };
}
