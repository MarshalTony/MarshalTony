/** Online applications for new entrants (S1 with PLE results, S5 with UCE results). Pure helpers — tested. */
export type AppStatus = "RECEIVED" | "INVITED" | "ADMITTED" | "WAITING_LIST" | "NOT_ADMITTED" | "WITHDRAWN";

export const APP_STATUS: { value: AppStatus; label: string; tone: "blue" | "amber" | "green" | "slate" | "red" }[] = [
  { value: "RECEIVED", label: "New", tone: "blue" },
  { value: "INVITED", label: "Invited for interview", tone: "amber" },
  { value: "ADMITTED", label: "Admitted", tone: "green" },
  { value: "WAITING_LIST", label: "Waiting list", tone: "slate" },
  { value: "NOT_ADMITTED", label: "Not admitted", tone: "red" },
  { value: "WITHDRAWN", label: "Withdrawn", tone: "slate" },
];
export const appStatusLabel = (s: string) => APP_STATUS.find((x) => x.value === s)?.label ?? s;

/** The entry classes and which national exam each needs. */
export const ENTRY_CLASSES = { S1: { exam: "PLE", aggregate: true }, S5: { exam: "UCE", aggregate: false } } as const;
export type EntryClass = keyof typeof ENTRY_CLASSES;
export const isEntryClass = (code: string): code is EntryClass => code in ENTRY_CLASSES;

/** PLE aggregates run from 4 (best) to 36. */
export const PLE_AGGREGATE = { min: 4, max: 36 } as const;

export function formatReference(year: number, n: number) {
  return `APP-${year}-${String(n).padStart(4, "0")}`;
}

/** Are applications being accepted today? Open switch on and not past the closing date (inclusive, Uganda date). */
export function applicationsAccepting(s: { applicationsOpen: boolean; applicationsCloseOn: Date | null }, todayIso: string): boolean {
  if (!s.applicationsOpen) return false;
  if (!s.applicationsCloseOn) return true;
  return todayIso <= s.applicationsCloseOn.toISOString().slice(0, 10);
}

/** Entry year to apply for: the one the school set, else next year. */
export function entryYearFor(set: number | null, today: Date): number {
  return set ?? today.getUTCFullYear() + 1;
}

/** A date + time typed in Uganda ("2026-12-05", "10:30") as an instant (Africa/Kampala is UTC+3 all year). */
export function kampalaDateTime(date: string, time: string): Date {
  return new Date(`${date}T${time || "09:00"}:00+03:00`);
}

/** "Sat 5 Dec 2026, 10:30" in Uganda time. */
export function fmtInterview(d: Date): string {
  const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Kampala", weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(d);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Kampala", hour: "2-digit", minute: "2-digit" }).format(d);
  return `${day}, ${time}`;
}

/** Age in whole years on 1 January of the entry year (as EMIS counts it). */
export function ageOnEntry(dob: Date, entryYear: number): number {
  const ref = Date.UTC(entryYear, 0, 1);
  let age = entryYear - dob.getUTCFullYear();
  if (Date.UTC(entryYear, dob.getUTCMonth(), dob.getUTCDate()) > ref) age--;
  return age;
}

/** Uploads on the public form: images are shrunk in the browser; PDFs must stay small so the whole form fits one request. */
export const UPLOAD_LIMIT = { pdfBytes: 1_200_000, totalBytes: 3_800_000 } as const;
