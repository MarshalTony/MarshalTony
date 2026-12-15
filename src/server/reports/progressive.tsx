import "server-only";
import { aLevelGrading, aLevelSubjectScales } from "../exams/alevel-grading";
import { cardDate } from "@/lib/card-date";
import React from "react";
import { Svg, Line, Polyline, Circle } from "@react-pdf/renderer";
import { prisma } from "@/lib/db";
import { Document, Page, Text, View, Image, Letterhead, loadBranding, brandingForManyPages, loadHeadSignature, renderPdf, C } from "./pdf-kit";
import { photoBuffers } from "./photos";
import { ensureFreshResults } from "../exams/approval";
import { DEFAULT_PAPER_BANDS } from "@/lib/uace";
import { changeOf, fmtChange, gradeFor, meanOf, positions, progressiveRows, type Band } from "@/lib/progressive";
import { studentName } from "@/lib/utils";
import { brandScale } from "@/lib/theme";
import { getSchool } from "../school";

/** Short column label for an exam: B.O.T / M.T / E.O.T / MOCK, else the exam's name. */
const examLabel = (code: string, name: string) => ({ BOT: "B.O.T", MOT: "M.T", EOT: "E.O.T", MOCK: "MOCK" } as Record<string, string>)[code] ?? name.slice(0, 10);
const num = (n: number | null) => (n == null ? "—" : Number.isInteger(n) ? String(n) : n.toFixed(1));
const pdfChange = (c: number | null) => fmtChange(c).replace("−", "-"); // Helvetica has no minus sign glyph

type Target = { termId: string; classId?: string | null; streamId?: string | null; studentId?: string | null };

/** Progressive term report: every subject's score in each exam of the term, side by side. Returns the PDF and how many cards. */
export async function renderProgressive(t: Target): Promise<{ pdf: Buffer; count: number } | { error: string }> {
  const term = await prisma.term.findUnique({ where: { id: t.termId }, include: { academicYear: true } });
  if (!term) return { error: "Term not found." };
  const yearId = term.academicYearId;
  // Who: one student, a stream or a class — by their enrolment in that year.
  const enrolWhere = t.studentId ? { studentId: t.studentId } : t.streamId ? { streamId: t.streamId } : t.classId ? { classId: t.classId } : null;
  if (!enrolWhere) return { error: "Choose a class, stream or student." };
  const targets = await prisma.enrollment.findMany({
    where: { academicYearId: yearId, ...enrolWhere, student: { status: t.studentId ? { not: "DELETED" } : "ACTIVE" } },
    include: { schoolClass: true, stream: true, student: true },
    orderBy: [{ stream: { name: "asc" } }, { student: { lastName: "asc" } }, { student: { firstName: "asc" } }],
  });
  if (!targets.length) return { error: "No students enrolled there in that year." };
  if (targets.length > 400) return { error: "Too many students for one PDF — choose a stream." };

  const exams = await prisma.exam.findMany({ where: { termId: term.id, isComposite: false }, include: { examType: true, classes: { select: { classId: true } } }, orderBy: [{ examType: { order: "asc" } }, { createdAt: "asc" }] });
  const classIds = [...new Set(targets.map((e) => e.classId))];
  const [b, school, headSig, photos, oScale, pScale] = await Promise.all([
    loadBranding().then((x) => brandingForManyPages(x)), getSchool(), loadHeadSignature(), photoBuffers(targets.map((e) => e.student.photoFileId), { maxPx: 300 }),
    prisma.gradingScale.findFirst({ where: { level: "O_LEVEL", appliesTo: "ALL", isDefault: true }, include: { bands: true } }),
    prisma.gradingScale.findFirst({ where: { level: "A_LEVEL", appliesTo: "PAPER", isDefault: true }, include: { bands: true } }),
  ]);
  const toBands = (s: typeof oScale): Band[] => (s?.bands ?? []).map((x) => ({ grade: x.grade, minScore: Number(x.minScore), maxScore: Number(x.maxScore), remark: x.remark }));
  const oBands = toBands(oScale), aBands = pScale?.bands.length ? toBands(pScale) : DEFAULT_PAPER_BANDS.map((x) => ({ grade: x.grade, minScore: x.minScore, maxScore: x.maxScore, remark: x.remark }));
  // S5–S6 percentage method (Settings → Grading): Principal / Subsidiary scales instead of the D1–F9 paper bands.
  const aMethod = await aLevelGrading();
  const aSubjectScales = aMethod === "PERCENT" ? await aLevelSubjectScales() : null;
  const asBands = (list: { grade: string; minScore: number; maxScore: number; remark: string }[]): Band[] => list.map((x) => ({ grade: x.grade, minScore: x.minScore, maxScore: x.maxScore, remark: x.remark }));
  const band = brandScale(school.themeColor)[800];
  const pages: React.ReactElement[] = [];

  for (const classId of classIds) {
    const classExams = exams.filter((e) => e.classes.some((c) => c.classId === classId));
    for (const e of classExams) await ensureFreshResults(e.id); // include marks saved since results were generated
    // Classmates (for class / stream averages and positions).
    const mates = await prisma.enrollment.findMany({ where: { academicYearId: yearId, classId, student: { status: "ACTIVE" } }, select: { studentId: true, streamId: true } });
    const mateIds = [...new Set([...mates.map((m) => m.studentId), ...targets.filter((x) => x.classId === classId).map((x) => x.studentId)])];
    const results = classExams.length ? await prisma.subjectResult.findMany({ where: { examId: { in: classExams.map((e) => e.id) }, studentId: { in: mateIds } }, select: { examId: true, studentId: true, subjectId: true, percentage: true, status: true } }) : [];
    const key = (ex: string, st: string, su: string) => `${ex}|${st}|${su}`;
    const pct = new Map(results.map((r) => [key(r.examId, r.studentId, r.subjectId), r.status === "MISSING" || r.percentage == null ? null : Number(r.percentage)]));
    const avgOf = (examId: string, studentId: string) => meanOf(results.filter((r) => r.examId === examId && r.studentId === studentId).map((r) => pct.get(key(examId, studentId, r.subjectId)) ?? null));
    const streamOf = new Map(mates.map((m) => [m.studentId, m.streamId]));
    const perExam = classExams.map((e) => {
      const avgs = new Map(mateIds.map((id) => [id, avgOf(e.id, id)] as [string, number | null]));
      const classAvg = meanOf([...avgs.values()]);
      return { exam: e, avgs, classAvg, classPos: positions(avgs), classSize: [...avgs.values()].filter((v) => v != null).length };
    });
    const studentsHere = targets.filter((x) => x.classId === classId);
    const subjectsBy = await prisma.studentSubject.findMany({ where: { academicYearId: yearId, studentId: { in: studentsHere.map((s) => s.studentId) } }, include: { subject: true }, orderBy: [{ subject: { reportOrder: "asc" } }, { subject: { name: "asc" } }] });
    const comments = classExams.length ? await prisma.reportComment.findMany({ where: { examId: { in: classExams.map((e) => e.id) }, studentId: { in: studentsHere.map((s) => s.studentId) } } }) : [];
    const level = studentsHere[0].schoolClass.level;
    const pctMode = level === "A_LEVEL" && aSubjectScales;
    const bands = level === "A_LEVEL" ? (pctMode ? asBands(aSubjectScales.principal) : aBands) : oBands;
    const subBands = pctMode && aSubjectScales.subsidiary.length ? asBands(aSubjectScales.subsidiary) : bands;

    for (const en of studentsHere) {
      const st = en.student;
      const subs = subjectsBy.filter((x) => x.studentId === st.id).map((x) => ({ id: x.subjectId, name: x.subject.name }));
      const subsidiaryIds = new Set(subjectsBy.filter((x) => x.studentId === st.id && x.subject.category === "SUBSIDIARY").map((x) => x.subjectId));
      const rows = progressiveRows(subs, classExams.map((e) => e.id), (ex, su) => pct.get(key(ex, st.id, su)) ?? null, (su) => (subsidiaryIds.has(su) ? subBands : bands));
      const myAvgs = perExam.map((p) => p.avgs.get(st.id) ?? null);
      const streamPos = perExam.map((p) => {
        const sameStream = new Map([...p.avgs].filter(([id]) => streamOf.get(id) === en.streamId));
        const pos = positions(sameStream);
        return { pos: pos.get(st.id) ?? null, size: [...sameStream.values()].filter((v) => v != null).length };
      });
      const overall = meanOf(myAvgs);
      // Latest comments written for this student in the term.
      const c = [...classExams].reverse().map((e) => comments.find((x) => x.examId === e.id && x.studentId === st.id)).find((x) => x && (x.classTeacherComment || x.headteacherComment));
      const photo = st.photoFileId ? photos.get(st.photoFileId) : undefined;
      pages.push(
        <Page key={st.id} size="A4" style={{ padding: 28, paddingBottom: 36, fontSize: 9, fontFamily: "Helvetica", color: C.dark }}>
          {b.logo ? <View fixed style={{ position: "absolute", top: 260, left: 147, width: 300, height: 300, opacity: 0.06 }}><Image src={b.logo} style={{ width: 300, height: 300, objectFit: "contain" }} /></View> : null}
          <Letterhead b={b} right={photo ? <Image src={photo} style={{ width: 58, height: 70, objectFit: "cover", borderWidth: 0.5, borderColor: C.line }} /> : undefined} />
          <View style={{ backgroundColor: band, paddingVertical: 5, paddingHorizontal: 8, marginBottom: 8 }}>
            <Text style={{ color: "white", fontFamily: "Helvetica-Bold", fontSize: 11.5, textAlign: "center" }}>PROGRESSIVE REPORT — {term.name.toUpperCase()}, {term.academicYear.name}</Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 8, gap: 14 }}>
            {[["Name", studentName(st).toUpperCase()], ["Adm. No.", st.admissionNo], ["Class", `${en.schoolClass.name} ${en.stream.name}`], ["Sex", st.gender === "MALE" ? "Male" : "Female"]].map(([k, v]) => (
              <Text key={k}><Text style={{ color: C.grey }}>{k}: </Text><Text style={{ fontFamily: "Helvetica-Bold" }}>{v}</Text></Text>
            ))}
          </View>

          {/* Subjects × exams */}
          <View style={{ borderWidth: 0.6, borderColor: C.line }}>
            <View style={{ flexDirection: "row", backgroundColor: "#f1f5f9", fontFamily: "Helvetica-Bold", fontSize: 8 }}>
              <Text style={{ flex: 1, padding: 4 }}>SUBJECT</Text>
              {classExams.map((e) => <Text key={e.id} style={{ width: 44, flexShrink: 0, padding: 4, textAlign: "center" }}>{examLabel(e.examType.code, e.examType.name)} %</Text>)}
              <Text style={{ width: 46, flexShrink: 0, padding: 4, textAlign: "center" }}>AVERAGE</Text>
              <Text style={{ width: 36, flexShrink: 0, padding: 4, textAlign: "center" }}>GRADE</Text>
              <Text style={{ width: 44, flexShrink: 0, padding: 4, textAlign: "center" }}>CHANGE</Text>
              <Text style={{ width: 78, flexShrink: 0, padding: 4 }}>REMARK</Text>
            </View>
            {rows.map((r, i) => (
              <View key={r.subjectId} style={{ flexDirection: "row", borderTopWidth: 0.4, borderColor: C.line, backgroundColor: i % 2 ? "#fafafa" : undefined }}>
                <Text style={{ flex: 1, padding: 3.5 }}>{r.name}</Text>
                {r.scores.map((s, j) => <Text key={j} style={{ width: 44, flexShrink: 0, padding: 3.5, textAlign: "center" }}>{num(s)}</Text>)}
                <Text style={{ width: 46, flexShrink: 0, padding: 3.5, textAlign: "center", fontFamily: "Helvetica-Bold" }}>{num(r.average)}</Text>
                <Text style={{ width: 36, flexShrink: 0, padding: 3.5, textAlign: "center", fontFamily: "Helvetica-Bold" }}>{r.grade ?? ""}</Text>
                <Text style={{ width: 44, flexShrink: 0, padding: 3.5, textAlign: "center", color: r.change == null || r.change === 0 ? C.grey : r.change > 0 ? "#047857" : "#b91c1c" }}>{pdfChange(r.change)}</Text>
                <Text style={{ width: 78, flexShrink: 0, padding: 3.5, fontSize: 7.5 }}>{r.remark ?? ""}</Text>
              </View>
            ))}
            {[
              ["AVERAGE", myAvgs.map(num), num(overall), true],
              ["CLASS AVERAGE", perExam.map((p) => num(p.classAvg)), num(meanOf(perExam.map((p) => p.classAvg))), false],
              ["POSITION IN CLASS", perExam.map((p) => (p.classPos.get(st.id) ? `${p.classPos.get(st.id)}/${p.classSize}` : "—")), "", false],
              ["POSITION IN STREAM", streamPos.map((p) => (p.pos ? `${p.pos}/${p.size}` : "—")), "", false],
            ].map(([label, vals, last, bold]) => (
              <View key={label as string} style={{ flexDirection: "row", borderTopWidth: label === "AVERAGE" ? 1 : 0.4, borderColor: label === "AVERAGE" ? C.dark : C.line, fontFamily: bold ? "Helvetica-Bold" : "Helvetica", backgroundColor: "#f8fafc" }}>
                <Text style={{ flex: 1, padding: 3.5, fontFamily: "Helvetica-Bold", fontSize: 8 }}>{label as string}</Text>
                {(vals as string[]).map((v, j) => <Text key={j} style={{ width: 44, flexShrink: 0, padding: 3.5, textAlign: "center" }}>{v}</Text>)}
                <Text style={{ width: 46, flexShrink: 0, padding: 3.5, textAlign: "center", fontFamily: "Helvetica-Bold" }}>{last as string}</Text>
                <Text style={{ width: 36 + 44 + 78, flexShrink: 0, padding: 3.5 }}>{label === "AVERAGE" && overall != null ? `Grade ${gradeFor(overall, bands)?.grade ?? ""} · change ${pdfChange(changeOf(myAvgs)) || "—"}` : ""}</Text>
              </View>
            ))}
          </View>

          {/* Progress chart + comments */}
          <View style={{ flexDirection: "row", gap: 14, marginTop: 12 }} wrap={false}>
            <View style={{ width: 230 }}>
              <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 4 }}>Progress this term</Text>
              <ProgressChart labels={classExams.map((e) => examLabel(e.examType.code, e.examType.name))} mine={myAvgs} cls={perExam.map((p) => p.classAvg)} colour={band} />
              <View style={{ flexDirection: "row", gap: 10, marginTop: 3, fontSize: 7.5 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}><View style={{ width: 12, height: 2, backgroundColor: band }} /><Text>{st.firstName}&apos;s average</Text></View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}><View style={{ width: 12, height: 2, backgroundColor: "#94a3b8" }} /><Text>Class average</Text></View>
              </View>
            </View>
            <View style={{ flex: 1, gap: 8 }}>
              {[["Class teacher's comment", c?.classTeacherComment], ["Head teacher's comment", c?.headteacherComment]].map(([k, v], i) => (
                <View key={k as string} style={{ borderWidth: 0.5, borderColor: C.line, padding: 6, minHeight: 46 }}>
                  <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 8, marginBottom: 3 }}>{k}</Text>
                  <Text>{v ?? ""}</Text>
                  {i === 1 && headSig ? <Image src={headSig} style={{ height: 26, maxWidth: 120, objectFit: "contain", marginTop: 2, alignSelf: "flex-end" }} /> : null}
                </View>
              ))}
            </View>
          </View>

          <Text style={{ marginTop: 10, fontSize: 7.5, color: C.grey }}>
            Scores are each examination&apos;s marks as a percentage{level === "O_LEVEL" ? " (activities of integration are on the term's competency report card)" : " (papers combined)"}. Change = latest examination minus the one before. Grades: {bands.map((x) => `${x.grade} ${x.minScore}–${Math.floor(x.maxScore)}`).join(", ")}.
          </Text>
          {term.endDate || term.nextTermStart ? (
            <Text style={{ marginTop: 6, textAlign: "center", fontFamily: "Helvetica-Bold", fontSize: 8.5 }}>
              Term ends {cardDate(term.endDate)}{term.nextTermStart ? ` · Next term begins ${cardDate(term.nextTermStart)}` : ""}
            </Text>
          ) : null}
          <Text fixed style={{ position: "absolute", bottom: 14, left: 28, right: 28, fontSize: 7, color: C.grey, textAlign: "center" }}>{b.name} · Progressive report · printed {new Date().toLocaleDateString("en-GB", { timeZone: "Africa/Kampala" })}</Text>
        </Page>,
      );
    }
  }
  const pdf = await renderPdf(<Document title={`Progressive report — ${term.name} ${term.academicYear.name}`} author={b.name}>{pages}</Document>);
  return { pdf, count: pages.length };
}

/** Small line chart: the learner's average in each exam against the class average (0–100). */
function ProgressChart({ labels, mine, cls, colour }: { labels: string[]; mine: (number | null)[]; cls: (number | null)[]; colour: string }) {
  const W = 230, H = 100, padL = 22, padB = 14, padT = 6, padR = 8;
  const x = (i: number) => padL + (labels.length <= 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (labels.length - 1));
  const y = (v: number) => padT + (1 - v / 100) * (H - padT - padB);
  const pts = (vals: (number | null)[]) => vals.map((v, i) => (v == null ? null : `${x(i)},${y(v)}`)).filter(Boolean).join(" ");
  return (
    <View style={{ width: W, height: H }}>
      <Svg width={W} height={H}>
        {[0, 50, 100].map((v) => <Line key={v} x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeWidth={0.6} />)}
        {cls.filter((v) => v != null).length > 1 && <Polyline points={pts(cls)} stroke="#94a3b8" strokeWidth={1.2} strokeDasharray="3,2" fill="none" />}
        {mine.filter((v) => v != null).length > 1 && <Polyline points={pts(mine)} stroke={colour} strokeWidth={1.8} fill="none" />}
        {mine.map((v, i) => (v == null ? null : <Circle key={i} cx={x(i)} cy={y(v)} r={2.4} fill={colour} />))}
      </Svg>
      {[0, 50, 100].map((v) => <Text key={v} style={{ position: "absolute", left: 0, top: y(v) - 4, fontSize: 6.5, color: C.grey }}>{v}</Text>)}
      {labels.map((l, i) => <Text key={i} style={{ position: "absolute", left: x(i) - 20, width: 40, top: H - 10, fontSize: 6.5, color: C.grey, textAlign: "center" }}>{l}</Text>)}
      {mine.map((v, i) => (v == null ? null : <Text key={`v${i}`} style={{ position: "absolute", left: x(i) - 15, width: 30, top: y(v) - 11, fontSize: 6.5, fontFamily: "Helvetica-Bold", color: colour, textAlign: "center" }}>{num(v)}</Text>))}
    </View>
  );
}
