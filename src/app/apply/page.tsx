import { prisma } from "@/lib/db";
import { applicationSettings, entryClasses } from "@/server/applications";
import { getSchool } from "@/server/school";
import { ApplicationForm } from "@/components/application-form";
import { fmtDate } from "@/lib/utils";

export default async function ApplyPage() {
  const [settings, classes, school] = await Promise.all([applicationSettings(), entryClasses(), getSchool()]);
  if (!settings.accepting) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <h2 className="text-lg font-semibold">Online applications are closed</h2>
        <p className="mt-2 text-sm text-slate-600">Please check again later or contact the school{school.phone ? <> on <a className="font-medium text-brand-700 underline" href={`tel:${school.phone.replace(/[^\d+]/g, "")}`}>{school.phone}</a></> : ""}.</p>
      </div>
    );
  }
  const combinations = await prisma.subjectCombination.findMany({ where: { isActive: true }, orderBy: { code: "asc" }, select: { id: true, code: true, name: true } });
  return (
    <>
      <div className="mb-5 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
        <h2 className="text-lg font-semibold">Apply for admission — {settings.entryYear}</h2>
        <p className="mt-1">For <b>Senior One</b> (with PLE results) and <b>Senior Five</b> (with UCE results). It takes about 10 minutes. Have ready: a passport photo of the child and the results slip (a clear phone photo is fine).</p>
        {settings.applicationsCloseOn && <p className="mt-1">Closing date: <b>{fmtDate(settings.applicationsCloseOn)}</b>.</p>}
        {settings.applicationsNote && <p className="mt-2 whitespace-pre-line">{settings.applicationsNote}</p>}
        <p className="mt-2">After you apply, the school will <b>call you</b> on the phone number you give.</p>
      </div>
      <ApplicationForm classes={classes.map((c) => ({ id: c.id, code: c.code as "S1" | "S5", name: c.name }))} combinations={combinations} />
    </>
  );
}
