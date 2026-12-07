import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { saveMarks } from "@/server/exams/marks";
import { generateResults } from "@/server/exams/results";
import { ensureFreshResults } from "@/server/exams/approval";
import { emailCards, ensureShares, sendList } from "@/server/report-shares";
import { GET as openCard } from "@/app/card/[token]/route";
import { adminUser, currentYearAndTerm, student, testClass } from "./helpers";

describe("sending report cards to parents", async () => {
  const admin = await adminUser();
  const { year, term } = await currentYearAndTerm();
  const cls = await testClass(43);
  const A = cls.streams[0];
  const eng = await prisma.subject.findFirstOrThrow({ where: { code: "ENG" } });
  const type = await prisma.examType.findUniqueOrThrow({ where: { code: "EOT" } });
  const mk = async (email: string | null) => {
    const s = await student(cls.id, A.id);
    await prisma.studentSubject.create({ data: { studentId: s.id, subjectId: eng.id, academicYearId: year.id } });
    const other = await prisma.guardian.create({ data: { fullName: `Aunt ${s.firstName}`, phone: "0700000001" } });
    const main = await prisma.guardian.create({ data: { fullName: `Parent ${s.firstName}`, phone: "0772000001", email } });
    await prisma.studentGuardian.createMany({ data: [{ studentId: s.id, guardianId: other.id, relationship: "Aunt" }, { studentId: s.id, guardianId: main.id, relationship: "Mother", isPrimary: true }] });
    return s;
  };
  const withEmail = await mk("parent@example.com");
  const noEmail = await mk(null);
  const exam = await prisma.exam.create({
    data: { name: `Share EOT ${cls.code}`, examTypeId: type.id, termId: term.id, status: "OPEN", classes: { create: [{ classId: cls.id }] }, subjects: { create: [{ classId: cls.id, subjectId: eng.id, maxMarks: 100 }] } },
  });
  await prisma.$transaction((tx) => saveMarks(tx, { examId: exam.id, streamId: A.id, subjectId: eng.id, entries: [{ studentId: withEmail.id, score: 70, status: "PRESENT" }, { studentId: noEmail.id, score: 55, status: "PRESENT" }], clear: [], user: admin }));
  await generateResults(exam.id);

  it("makes one stable link per learner and lists the main parent", async () => {
    const a = await ensureShares(exam.id, [withEmail.id, noEmail.id]);
    const b = await ensureShares(exam.id, [withEmail.id, noEmail.id]);
    expect(a.get(withEmail.id)!.token).toBe(b.get(withEmail.id)!.token);
    expect(a.get(withEmail.id)!.token).toMatch(/^[A-Za-z0-9_-]{22}$/);
    const rows = await sendList(exam.id, { streamId: A.id });
    const r = rows.find((x) => x.studentId === withEmail.id)!;
    expect(r.parent?.relationship).toBe("Mother");
    expect(r.parent?.email).toBe("parent@example.com");
    expect(rows.find((x) => x.studentId === noEmail.id)!.parent?.email).toBeNull();
  });

  it("learners added after the results were made appear once the results are refreshed", async () => {
    const late = await mk(null);
    expect((await sendList(exam.id, { streamId: A.id })).some((r) => r.studentId === late.id)).toBe(false);
    expect(await ensureFreshResults(exam.id)).toBe(true);
    expect((await sendList(exam.id, { streamId: A.id })).some((r) => r.studentId === late.id)).toBe(true);
    expect(await ensureFreshResults(exam.id)).toBe(false); // nothing changed since
  });

  it("emails only parents with an email and records the outcome (never 'sent' without a provider)", async () => {
    const out = await emailCards(exam.id, [withEmail.id, noEmail.id], admin);
    const by = Object.fromEntries(out.map((o) => [o.studentId, o.status]));
    expect(by[noEmail.id]).toBe("NO_EMAIL");
    expect(by[withEmail.id]).toBe(process.env.SMTP_HOST ? expect.any(String) : "NOT_CONFIGURED");
    const share = await prisma.reportCardShare.findUniqueOrThrow({ where: { studentId_examId: { studentId: withEmail.id, examId: exam.id } } });
    expect(share.emailTo).toBe("parent@example.com");
    expect(share.emailStatus).toBe(by[withEmail.id]);
  });

  it("the private link opens the card as a PDF and counts the opening; bad or expired links do not", async () => {
    const share = await prisma.reportCardShare.findUniqueOrThrow({ where: { studentId_examId: { studentId: withEmail.id, examId: exam.id } } });
    const res = await openCard(new Request("http://x"), { params: Promise.resolve({ token: share.token }) });
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(Buffer.from(await res.arrayBuffer()).subarray(0, 4).toString()).toBe("%PDF");
    expect((await prisma.reportCardShare.findUniqueOrThrow({ where: { id: share.id } })).openedCount).toBe(1);

    expect((await openCard(new Request("http://x"), { params: Promise.resolve({ token: "AAAAAAAAAAAAAAAAAAAAAA" }) })).status).toBe(404);
    expect((await openCard(new Request("http://x"), { params: Promise.resolve({ token: "../etc" }) })).status).toBe(404);
    await prisma.reportCardShare.update({ where: { id: share.id }, data: { expiresAt: new Date("2020-01-01") } });
    expect((await openCard(new Request("http://x"), { params: Promise.resolve({ token: share.token }) })).status).toBe(410);
    // Sending again gives the same link a new expiry date.
    await ensureShares(exam.id, [withEmail.id]);
    expect((await prisma.reportCardShare.findUniqueOrThrow({ where: { id: share.id } })).expiresAt.getTime()).toBeGreaterThan(Date.now());
  });
});
