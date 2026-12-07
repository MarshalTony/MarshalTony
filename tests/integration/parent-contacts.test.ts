import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { parentContactRows, saveParentContacts } from "@/server/parent-contacts";
import { adminUser, student, testClass } from "./helpers";

describe("parent contacts grid", async () => {
  const admin = await adminUser();
  const cls = await testClass(44);
  const A = cls.streams[0];
  const a = await student(cls.id, A.id);
  const b = await student(cls.id, A.id); // sibling of a (same parent)
  const c = await student(cls.id, A.id); // no parent yet
  const mum = await prisma.guardian.create({ data: { fullName: "Mum Shared", phone: "0772111111" } });
  const aunt = await prisma.guardian.create({ data: { fullName: "Aunt Other", phone: "0772222222" } });
  await prisma.studentGuardian.createMany({ data: [
    { studentId: a.id, guardianId: aunt.id, relationship: "Aunt" },
    { studentId: a.id, guardianId: mum.id, relationship: "Mother", isPrimary: true },
    { studentId: b.id, guardianId: mum.id, relationship: "Mother", isPrimary: true },
  ] });

  it("lists the main (primary) parent per learner, with siblings sharing", async () => {
    const rows = await parentContactRows({ classId: cls.id, streamId: A.id });
    const ra = rows.find((r) => r.studentId === a.id)!;
    expect(ra.guardianId).toBe(mum.id);
    expect(ra.shared).toBe(1);
    expect(rows.find((r) => r.studentId === c.id)!.guardianId).toBeNull();
  });

  it("adds emails, creates a missing parent and refuses bad input", async () => {
    await expect(saveParentContacts([{ studentId: a.id, guardianId: mum.id, fullName: "Mum Shared", relationship: "Mother", phone: "0772111111", email: "not-an-email" }], admin.id)).rejects.toThrow(/not an email/);
    await expect(saveParentContacts([
      { studentId: a.id, guardianId: mum.id, fullName: "Mum Shared", relationship: "Mother", phone: "0772111111", email: "mum@example.com" },
      { studentId: b.id, guardianId: mum.id, fullName: "Mum Shared", relationship: "Mother", phone: "0772111111", email: "other@example.com" },
    ], admin.id)).rejects.toThrow(/changed differently/);
    const out = await saveParentContacts([
      { studentId: a.id, guardianId: mum.id, fullName: "Mum Shared", relationship: "Mother", phone: "0772111111", email: "Mum@Example.com" },
      { studentId: c.id, guardianId: null, fullName: "Dad New", relationship: "Father", phone: "0701333333", email: "dad@example.com" },
    ], admin.id);
    expect(out).toEqual({ updated: 1, added: 1 });
    expect((await prisma.guardian.findUniqueOrThrow({ where: { id: mum.id } })).email).toBe("mum@example.com");
    const rows = await parentContactRows({ classId: cls.id });
    expect(rows.find((r) => r.studentId === b.id)!.email).toBe("mum@example.com"); // sibling sees it too
    const rc = rows.find((r) => r.studentId === c.id)!;
    expect(rc).toMatchObject({ fullName: "Dad New", relationship: "Father", email: "dad@example.com" });
    expect((await prisma.studentGuardian.findFirstOrThrow({ where: { studentId: c.id } })).isPrimary).toBe(true);
  });
});
