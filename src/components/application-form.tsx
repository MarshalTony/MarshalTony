"use client";
/* eslint-disable @next/next/no-img-element */
import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Camera, FileText, Loader2, Send } from "lucide-react";
import { submitApplicationAction } from "@/server/actions/apply";
import { resizeImage } from "@/lib/resize-image";
import { signalNavigation } from "@/lib/nav-signal";
import { PLE_AGGREGATE, UPLOAD_LIMIT } from "@/lib/applications";
import { HomeLocationPicker } from "./home-location-picker";

type Cls = { id: string; code: "S1" | "S5"; name: string };
const input = "h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-base focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200";

function Field({ label, name, required, hint, error, children }: { label: string; name?: string; required?: boolean; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block" htmlFor={name}>
      <span className="mb-1 block text-sm font-medium text-slate-800">{label}{required && <span className="text-red-600"> *</span>}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-red-700">{error}</span>}
    </label>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h3 className="mb-4 flex items-center gap-2 text-base font-semibold"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-700 text-sm text-white">{n}</span>{title}</h3>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/** Public online application (S1 / S5). Images are shrunk in the browser so the whole form fits in one upload. */
export function ApplicationForm({ classes, combinations }: { classes: Cls[]; combinations: { id: string; code: string; name: string }[] }) {
  const router = useRouter();
  const [cls, setCls] = React.useState<"S1" | "S5" | "">(classes.length === 1 ? classes[0].code : "");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [previews, setPreviews] = React.useState<Record<string, string>>({});
  const errorRef = React.useRef<HTMLDivElement>(null);
  const exam = cls === "S5" ? "UCE" : "PLE";
  const fe = (k: string) => fieldErrors[k];

  const fail = (msg: string, fields: Record<string, string> = {}) => {
    setError(msg); setFieldErrors(fields); setPending(false);
    requestAnimationFrame(() => errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };

  const onFile = (key: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    setPreviews((p) => ({ ...p, [key]: f ? (f.type.startsWith("image/") ? URL.createObjectURL(f) : `pdf:${f.name}`) : "" }));
  };

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setPending(true); setError(null); setFieldErrors({});
    const form = e.currentTarget;
    const fd = new FormData(form);
    try {
      for (const [key, max] of [["photo", 800], ["resultSlip", 1600], ["report", 1600]] as const) {
        const f = fd.get(key);
        if (!(f instanceof File) || f.size === 0) { fd.delete(key); continue; }
        if (f.type === "application/pdf") {
          if (f.size > UPLOAD_LIMIT.pdfBytes) return fail("A PDF is too large (max 1.2 MB). Take a clear photo of the page instead.", { [key]: "Too large — use a photo" });
          continue;
        }
        try { fd.set(key, (await resizeImage(f, max)).file); }
        catch { return fail("This picture could not be read. Use a JPG or PNG photo (on iPhone: Settings → Camera → Formats → Most Compatible).", { [key]: "Could not read this picture" }); }
      }
      const r = await submitApplicationAction(null, fd);
      if (!r.ok) return fail(r.error ?? "Something went wrong. Please try again.", r.fieldErrors ?? {});
      const to = r.redirect ?? "/apply/done";
      signalNavigation(to);
      router.push(to);
    } catch {
      fail("Could not reach the school's system — check your internet connection and press Send again. Nothing was lost.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate={false}>
      {error && (
        <div ref={errorRef} role="alert" className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
        </div>
      )}
      {/* Honeypot for robots — hidden from people and screen readers. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>

      <Section n={1} title="Class applying for">
        <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2" role="radiogroup" aria-label="Class">
          {classes.map((c) => (
            <label key={c.id} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${cls === c.code ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-slate-300"}`}>
              <input type="radio" name="classCode" value={c.code} required checked={cls === c.code} onChange={() => setCls(c.code)} className="mt-1 h-4 w-4 accent-brand-700" />
              <span><b className="block">{c.name}</b><span className="text-sm text-slate-600">{c.code === "S1" ? "With PLE results" : "With UCE results — choose a combination"}</span></span>
            </label>
          ))}
        </div>
        {fe("classCode") && <p className="text-xs font-medium text-red-700 sm:col-span-2">{fe("classCode")}</p>}
        {cls === "S5" && (
          <Field label="Subject combination wanted" name="combinationId" required error={fe("combinationId")}>
            <select id="combinationId" name="combinationId" required className={input} defaultValue="">
              <option value="" disabled>Choose…</option>
              {combinations.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
            </select>
          </Field>
        )}
        <Field label="Day or boarding" name="residence" required>
          <select id="residence" name="residence" className={input} defaultValue="BOARDING"><option value="BOARDING">Boarding</option><option value="DAY">Day scholar</option></select>
        </Field>
      </Section>

      <Section n={2} title="The child">
        <Field label="Surname" name="lastName" required error={fe("lastName")}><input id="lastName" name="lastName" required maxLength={60} autoComplete="family-name" className={input} /></Field>
        <Field label="First name" name="firstName" required error={fe("firstName")}><input id="firstName" name="firstName" required maxLength={60} autoComplete="given-name" className={input} /></Field>
        <Field label="Other names" name="otherNames"><input id="otherNames" name="otherNames" maxLength={60} className={input} /></Field>
        <Field label="Sex" required error={fe("gender")}>
          <div className="flex h-11 items-center gap-6">
            <label className="flex items-center gap-2"><input type="radio" name="gender" value="MALE" required className="h-4 w-4 accent-brand-700" />Male</label>
            <label className="flex items-center gap-2"><input type="radio" name="gender" value="FEMALE" className="h-4 w-4 accent-brand-700" />Female</label>
          </div>
        </Field>
        <Field label="Date of birth" name="dateOfBirth" required error={fe("dateOfBirth")}><input id="dateOfBirth" name="dateOfBirth" type="date" required className={input} /></Field>
        <Field label="Nationality" name="nationality"><input id="nationality" name="nationality" defaultValue="Ugandan" maxLength={40} className={input} /></Field>
        <Field label="Religion" name="religion"><input id="religion" name="religion" maxLength={40} className={input} /></Field>
        <Field label="LIN (Learner Identification Number)" name="linNumber" hint="If the child has one"><input id="linNumber" name="linNumber" maxLength={30} className={input} /></Field>
        <div className="sm:col-span-2"><span className="mb-1 block text-sm font-medium text-slate-800">Home — choose the district, then narrow down to the village</span></div>
        <HomeLocationPicker className="sm:col-span-2" />
        <div className="sm:col-span-2"><Field label="Home address — more details (optional)" name="homeAddress" hint="e.g. near the church, plot number"><input id="homeAddress" name="homeAddress" maxLength={200} className={input} /></Field></div>
      </Section>

      <Section n={3} title={`Previous school and ${exam} results`}>
        <div className="sm:col-span-2"><Field label="Previous school" name="previousSchool" required error={fe("previousSchool")}><input id="previousSchool" name="previousSchool" required maxLength={120} className={input} /></Field></div>
        <Field label={`${exam} index number`} name="examIndexNo"><input id="examIndexNo" name="examIndexNo" maxLength={30} className={input} /></Field>
        <Field label={`Year of ${exam}`} name="examYear"><input id="examYear" name="examYear" type="number" inputMode="numeric" min={2015} max={2100} defaultValue={new Date().getFullYear()} className={input} /></Field>
        {cls !== "S5" && (
          <Field label="PLE aggregate" name="examAggregate" hint={`${PLE_AGGREGATE.min} (best) to ${PLE_AGGREGATE.max}`} error={fe("examAggregate")}>
            <input id="examAggregate" name="examAggregate" type="number" inputMode="numeric" min={PLE_AGGREGATE.min} max={PLE_AGGREGATE.max} className={input} />
          </Field>
        )}
        <div className={cls === "S5" ? "sm:col-span-2" : ""}>
          <Field label={cls === "S5" ? "UCE results (grades in the main subjects)" : "Grades (optional)"} name="examResults" hint={cls === "S5" ? "e.g. Maths A, English B, Physics B, Chemistry C…" : "e.g. English D1, Maths D2, Science C3, SST D1"}>
            <input id="examResults" name="examResults" maxLength={300} className={input} />
          </Field>
        </div>
      </Section>

      <Section n={4} title="Parent or guardian">
        <Field label="Full name" name="guardianName" required error={fe("guardianName")}><input id="guardianName" name="guardianName" required maxLength={120} autoComplete="name" className={input} /></Field>
        <Field label="Relationship to the child" name="guardianRelationship" required error={fe("guardianRelationship")}>
          <select id="guardianRelationship" name="guardianRelationship" required className={input} defaultValue="">
            <option value="" disabled>Choose…</option>
            {["Father", "Mother", "Guardian", "Uncle", "Aunt", "Grandparent", "Sibling", "Sponsor"].map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Phone number" name="guardianPhone" required hint="The school will call this number" error={fe("guardianPhone")}><input id="guardianPhone" name="guardianPhone" type="tel" inputMode="tel" required placeholder="07…" autoComplete="tel" className={input} /></Field>
        <Field label="Another phone number" name="guardianAltPhone" error={fe("guardianAltPhone")}><input id="guardianAltPhone" name="guardianAltPhone" type="tel" inputMode="tel" placeholder="07…" className={input} /></Field>
        <Field label="Email" name="guardianEmail" error={fe("guardianEmail")}><input id="guardianEmail" name="guardianEmail" type="email" autoComplete="email" className={input} /></Field>
        <Field label="Occupation" name="guardianOccupation"><input id="guardianOccupation" name="guardianOccupation" maxLength={80} className={input} /></Field>
        <div className="sm:col-span-2"><Field label="Health information the school should know (allergies, conditions)" name="medicalInfo"><textarea id="medicalInfo" name="medicalInfo" rows={2} maxLength={500} className={`${input} h-auto py-2`} /></Field></div>
      </Section>

      <Section n={5} title="Documents">
        {([
          ["photo", "Passport photo of the child", true, "image/*", "A clear photo of the face on a plain background."],
          ["resultSlip", `${exam} results slip`, true, "image/*,application/pdf", "A clear phone photo of the slip, or a PDF (max 1.2 MB)."],
          ["report", "Last school report", false, "image/*,application/pdf", "Optional."],
        ] as const).map(([key, label, req, accept, hint]) => (
          <Field key={key} label={label} name={key} required={req} hint={hint} error={fe(key)}>
            <span className="flex items-center gap-3">
              <input id={key} name={key} type="file" accept={accept} required={req} onChange={onFile(key)}
                className="block w-full text-sm file:mr-3 file:h-11 file:cursor-pointer file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:font-medium file:text-brand-800 hover:file:bg-brand-100" />
              {previews[key]?.startsWith("blob:") && <img src={previews[key]} alt="" className="h-14 w-12 shrink-0 rounded border object-cover" />}
              {previews[key]?.startsWith("pdf:") && <FileText className="h-8 w-8 shrink-0 text-slate-500" aria-label="PDF chosen" />}
            </span>
          </Field>
        ))}
        <p className="flex items-center gap-1.5 text-xs text-slate-500 sm:col-span-2"><Camera className="h-4 w-4" />On a phone you can take the photos with the camera.</p>
      </Section>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="declaration" required className="mt-0.5 h-5 w-5 accent-brand-700" />
          <span>I confirm that the information given is true. I understand that the school will contact me on the phone number above and that false information may lead to the application being refused.</span>
        </label>
        <button type="submit" disabled={pending} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-700 text-base font-semibold text-white hover:bg-brand-800 disabled:opacity-70 sm:w-auto sm:px-8">
          {pending ? <><Loader2 className="h-5 w-5 animate-spin" />Sending… please wait</> : <><Send className="h-5 w-5" />Send application</>}
        </button>
      </div>
    </form>
  );
}
