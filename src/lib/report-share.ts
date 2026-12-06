/** Sending report cards to parents: private links, messages and simple rules. Pure — tested in tests/unit/report-share.test.ts. */
import { fillMessage } from "./whatsapp";

/** How long a parent's link keeps working (days from when it was made). */
export const SHARE_DAYS = 120;
/** Cards emailed per server call (each card is rendered and sent; keeps a call well under Vercel's 60 s). */
export const EMAIL_BATCH = 4;

export function shareExpiry(from: Date = new Date()): Date {
  return new Date(from.getTime() + SHARE_DAYS * 24 * 60 * 60 * 1000);
}

export function shareExpired(expiresAt: Date, now: Date = new Date()): boolean {
  return expiresAt.getTime() < now.getTime();
}

/** Private link for one card: <site>/card/<token>. */
export function shareUrl(site: string, token: string): string {
  return `${site.replace(/\/$/, "")}/card/${token}`;
}

/** "Okello Peter — EOT Term 3 2026.pdf" style file name, safe for email clients. */
export function cardFileName(student: string, exam: string): string {
  const clean = `${student} - ${exam}`.replace(/[^A-Za-z0-9 .,()_-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 90);
  return `${clean || "Report card"}.pdf`;
}

export const SHARE_TEMPLATES = {
  whatsapp:
    "Dear {parent}, greetings from {school}. {first}'s report card for {exam} ({class}) is ready. Open it here: {link}\nThe card carries a QR code that proves it is genuine. For any question, please contact the school.",
  emailSubject: "{first}'s report card — {exam}",
  emailBody:
    "Dear {parent},\n\nGreetings from {school}.\n\nPlease find attached the report card of {student} ({class}) for {exam}.\nYou can also open it at any time here: {link}\n\nThe card carries a QR code: scan it to confirm that it is genuine.\n\nKind regards,\n{school}",
} as const;

export type ShareVars = { parent: string; student: string; first: string; class: string; exam: string; school: string; link: string };

export function shareMessage(template: string, v: ShareVars): string {
  return fillMessage(template, v);
}

/** What the office sees for the email column. */
export function emailState(row: { email: string | null; emailStatus: string | null; emailedAt: Date | null; emailTo: string | null }):
  "NO_EMAIL" | "NOT_SENT" | "SENT" | "FAILED" | "CHANGED" {
  if (!row.email) return "NO_EMAIL";
  if (!row.emailStatus) return "NOT_SENT";
  if (row.emailStatus !== "SENT") return "FAILED";
  // Sent to an old address: the parent's email was corrected since.
  if (row.emailTo && row.emailTo.toLowerCase() !== row.email.toLowerCase()) return "CHANGED";
  return "SENT";
}
