/** Daily class register: pure helpers (summaries, streaks, dates). */
export type AttStatus = "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";
export type AttSummary = { present: number; late: number; absent: number; excused: number; days: number; pct: number | null };

/** Present = on time + late; % = present ÷ days recorded. */
export function summarise(counts: Partial<Record<AttStatus, number>>): AttSummary {
  const p = counts.PRESENT ?? 0, late = counts.LATE ?? 0, absent = counts.ABSENT ?? 0, excused = counts.EXCUSED ?? 0;
  const days = p + late + absent + excused;
  return { present: p + late, late, absent, excused, days, pct: days ? Math.round(((p + late) / days) * 100) : null };
}

/** Line printed on report cards; null when nothing was recorded this term. */
export function attendanceLine(s: AttSummary): string | null {
  if (!s.days) return null;
  const extra = [s.absent ? `absent ${s.absent}` : "", s.late ? `late ${s.late}` : "", s.excused ? `excused ${s.excused}` : ""].filter(Boolean).join(", ");
  return `Days present: ${s.present} of ${s.days} (${s.pct}%)${extra ? ` — ${extra}` : ""}`;
}

/** Days absent in a row, counting back from the newest record (statuses newest first). */
export function absentStreak(newestFirst: AttStatus[]): number {
  let n = 0;
  for (const s of newestFirst) { if (s !== "ABSENT") break; n++; }
  return n;
}

/** Today's date (YYYY-MM-DD) in Uganda. */
export function kampalaToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Kampala" }).format(now);
}

export function weekdayOf(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
}

export function inTerm(iso: string, term: { startDate: Date; endDate: Date } | null): boolean {
  if (!term) return true;
  const d = new Date(`${iso}T00:00:00Z`).getTime();
  return d >= term.startDate.getTime() && d <= term.endDate.getTime();
}

/** "08:05" in Uganda time. */
export function kampalaTime(d: Date): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Kampala", hour: "2-digit", minute: "2-digit" }).format(d);
}
