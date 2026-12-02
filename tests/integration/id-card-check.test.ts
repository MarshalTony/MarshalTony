import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { issueIdTokens, recordIdIssues } from "@/server/reports/verify";
import { readyToPrint, studentCardStatus } from "@/server/id-card-check";
import { student, testClass } from "./helpers";

describe("ID card check", async () => {
  const cls = await testClass(41);
  const photo = await prisma.storedFile.create({ data: { key: `t/${cls.id}.jpg`, originalName: "p.jpg", mimeType: "image/jpeg", size: 1, category: "STUDENT_PHOTO", data: new Uint8Array([1]) } });

  it("lists who needs a card and who can be printed now", async () => {
    const valid = await student(cls.id, cls.streams[0].id, { photoFileId: photo.id });
    const never = await student(cls.id, cls.streams[0].id, { photoFileId: photo.id });
    const noPhoto = await student(cls.id, cls.streams[0].id);
    await issueIdTokens([{ id: valid.id, validUntil: new Date("2030-12-31") }]);
    await recordIdIssues([valid.id]);
    const list = await studentCardStatus({ classId: cls.id });
    const need = Object.fromEntries(list.map((s) => [s.id, s.need]));
    expect(need[valid.id]).toBe("OK");
    expect(need[never.id]).toBe("NEVER");
    expect(need[noPhoto.id]).toBe("NEVER");
    expect(readyToPrint(list)).toEqual([never.id]); // needs a card AND has a photo
  });

  it("an expired card is cancelled on reprint and a new card (new QR, new dates) is issued", async () => {
    const s = await student(cls.id, cls.streams[1].id, { photoFileId: photo.id });
    await prisma.idCardIssue.create({ data: { studentId: s.id, token: `old${s.id}`.slice(0, 40), validUntil: new Date("2025-12-31"), timesIssued: 1, firstIssuedAt: new Date("2022-02-01") } });
    expect((await studentCardStatus({ id: s.id }))[0].need).toBe("EXPIRED");
    const t = await issueIdTokens([{ id: s.id, validUntil: new Date("2029-12-31") }]);
    expect(t.get(s.id)!.token).not.toBe(`old${s.id}`.slice(0, 40));
    expect(t.get(s.id)!.validUntil.toISOString().slice(0, 10)).toBe("2029-12-31");
    const old = await prisma.idCardIssue.findFirstOrThrow({ where: { studentId: s.id, token: `old${s.id}`.slice(0, 40) } });
    expect(old.cancelReason).toBe("EXPIRED");
    await recordIdIssues([s.id]);
    expect((await studentCardStatus({ id: s.id }))[0].need).toBe("OK");
  });
});
