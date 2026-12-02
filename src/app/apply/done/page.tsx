import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { getSchool } from "@/server/school";

export default async function ApplyDone({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  const school = await getSchool();
  return (
    <div className="rounded-xl border border-emerald-200 bg-white p-6 text-center shadow-sm">
      <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
      <h2 className="mt-3 text-xl font-semibold">Application received</h2>
      {ref && /^APP-\d{4}-\d{4,}$/.test(ref) && (
        <p className="mt-3">Your reference number is<br /><span className="mt-1 inline-block rounded-md bg-slate-100 px-3 py-1.5 font-mono text-2xl font-bold tracking-wide">{ref}</span></p>
      )}
      <p className="mx-auto mt-4 max-w-md text-sm text-slate-600">Thank you. Write down the reference number. The school will <b>call you</b> on the phone number you gave to invite the child for an interview or tell you the decision.</p>
      {school.phone && <p className="mt-2 text-sm text-slate-600">Questions? Call the school on <a className="font-medium text-brand-700 underline" href={`tel:${school.phone.replace(/[^\d+]/g, "")}`}>{school.phone}</a>.</p>}
      <div className="mt-5 flex justify-center gap-3 print:hidden">
        <Link href="/apply" className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50">Apply for another child</Link>
      </div>
    </div>
  );
}
