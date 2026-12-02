import Link from "next/link";
import { BarChart3, CalendarCheck, Check, FileText, IdCard, Inbox, ListChecks, Megaphone, MessageSquare, Pencil, Search, UserPlus, Users, Wallet } from "lucide-react";
import type { QuickTask } from "@/lib/quick-tasks";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  check: Check, pencil: Pencil, message: MessageSquare, list: ListChecks, file: FileText, calendar: CalendarCheck, search: Search,
  userPlus: UserPlus, inbox: Inbox, idcard: IdCard, wallet: Wallet, chart: BarChart3, users: Users, megaphone: Megaphone,
};

/** Big buttons for the jobs this person does most (top of the dashboard). */
export function QuickTasks({ tasks }: { tasks: (QuickTask & { badge?: string })[] }) {
  if (!tasks.length) return null;
  return (
    <section aria-label="Quick tasks">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Quick tasks</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tasks.map((t) => {
          const Icon = ICONS[t.icon] ?? Check;
          return (
            <Link key={t.key} href={t.href} className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-brand-400 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 group-hover:bg-brand-700 group-hover:text-white"><Icon className="h-5 w-5" /></span>
              <span className="min-w-0">
                <span className="block font-semibold leading-tight text-slate-900">{t.label}</span>
                {t.badge && <span className="mt-1 inline-block whitespace-nowrap rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-semibold text-white">{t.badge}</span>}
                <span className="mt-0.5 block text-xs leading-snug text-slate-500">{t.hint}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
