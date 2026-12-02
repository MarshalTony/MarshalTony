export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { getSchool } from "@/server/school";
import { SchoolLogo } from "@/components/logo";
import { ThemeStyle } from "@/components/theme-style";

export async function generateMetadata(): Promise<Metadata> {
  const school = await getSchool();
  return { title: `Apply for admission — ${school.name}`, description: `Online application for Senior One and Senior Five at ${school.name}.` };
}

/** Public online application pages: school header in its colour, no sign-in. */
export default async function ApplyLayout({ children }: { children: React.ReactNode }) {
  const school = await getSchool();
  const contacts = [school.poBox, school.address].filter(Boolean).join(", ");
  return (
    <div className="min-h-screen bg-slate-50">
      <ThemeStyle />
      <header className="bg-brand-900 px-4 py-6 text-white">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-3 text-center">
          <SchoolLogo fileId={school.logoFileId} size={72} tile />
          <div>
            <h1 className="text-xl font-bold sm:text-2xl">{school.name}</h1>
            {school.motto && <p className="mt-1 text-sm italic text-brand-100">&ldquo;{school.motto}&rdquo;</p>}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
      <footer className="mx-auto max-w-3xl px-4 pb-8 text-center text-xs text-slate-500">
        {contacts && <p>{contacts}</p>}
        <p>{[school.phone, school.email].filter(Boolean).join(" · ")}</p>
      </footer>
    </div>
  );
}
