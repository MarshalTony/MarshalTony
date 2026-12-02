import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { admitApplication, createApplication } from "@/server/applications";
import { adminUser, currentYearAndTerm, RUN, testClass } from "./helpers";

describe("online applications", async () => {
  const user = await adminUser();
  const { year } = await currentYearAndTerm();
  const cls = await testClass(31);
  const entryYear = year.startDate.getUTCFullYear();

  const apply = async (first: string) => {
    const photo = await prisma.storedFile.create({ data: { key: `application/${RUN}/${first}.jpg`, originalName: "p.jpg", mimeType: "image/jpeg", size: 3, category: "APPLICATION", data: new Uint8Array([1, 2, 3]) } });
    return prisma.$transaction((tx) => createApplication(tx, {
      entryYear, classId: cls.id, residence: "BOARDING", lastName: `App${RUN}`, firstName: first, gender: "FEMALE", dateOfBirth: new Date("2013-05-04"),
      previousSchool: "Kyamuhunga P/S", examAggregate: 8, guardianName: `Parent ${RUN}`, guardianRelationship: "Mother", guardianPhone: "0772123456", photoFileId: photo.id,
    }));
  };

  it("gives each application the next reference for its entry year", async () => {
    const a = await apply("Ann"), b = await apply("Beth");
    expect(a.reference).toMatch(new RegExp(`^APP-${entryYear}-\\d{4}$`));
    expect(Number(b.reference.slice(-4))).toBe(Number(a.reference.slice(-4)) + 1);
    expect(a.status).toBe("RECEIVED");
  });

  it("Admit registers the student with enrolment, parent and the photo, and can only happen once", async () => {
    const a = await apply("Cate");
    const s = await prisma.$transaction((tx) => admitApplication(tx, a.id, cls.streams[1].id, user.id));
    expect(s.admissionNo).toMatch(new RegExp(`^BOHS/${entryYear}/`));
    expect(s.classId).toBe(cls.id);
    expect(s.streamId).toBe(cls.streams[1].id);
    expect(s.photoFileId).toBe(a.photoFileId);
    expect((await prisma.storedFile.findUniqueOrThrow({ where: { id: a.photoFileId! } })).category).toBe("STUDENT_PHOTO");
    expect(await prisma.enrollment.count({ where: { studentId: s.id, academicYearId: year.id } })).toBe(1);
    const link = await prisma.studentGuardian.findFirstOrThrow({ where: { studentId: s.id }, include: { guardian: true } });
    expect(link.guardian.phone).toBe("0772123456");
    expect(link.relationship).toBe("Mother");
    const after = await prisma.admissionApplication.findUniqueOrThrow({ where: { id: a.id } });
    expect(after.status).toBe("ADMITTED");
    expect(after.studentId).toBe(s.id);
    expect(await prisma.auditLog.count({ where: { action: "ADMIT_APPLICATION", entityId: a.id } })).toBe(1);
    await expect(prisma.$transaction((tx) => admitApplication(tx, a.id, cls.streams[0].id, user.id))).rejects.toThrow(/already been admitted/);
  });
});
