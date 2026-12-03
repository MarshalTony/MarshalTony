/** Click-to-WhatsApp: links that open a chat with the message already typed (wa.me). Free; the office presses Send. Tested. */

/** Phone number as WhatsApp wants it: country code + number, digits only (Uganda: 0772… → 256772…). Null if it does not look like a phone. */
export function waNumber(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let d = raw.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = `256${d.slice(1)}`;
  else if (d.length === 9 && d.startsWith("7")) d = `256${d}`;
  d = d.replace(/\D/g, "");
  return d.length >= 10 && d.length <= 15 ? d : null;
}

/** https://wa.me/256772123456?text=… (null when the number is not usable). */
export function waLink(phone: string | null | undefined, text?: string): string | null {
  const n = waNumber(phone);
  if (!n) return null;
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** Fills {parent}, {student}, {first}, {class}, {school} … (unknown blanks are left as they are). */
export function fillMessage(template: string, vars: Record<string, string | null | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (vars[k] != null && vars[k] !== "" ? String(vars[k]) : m));
}

/** "Mr Okello Peter" → "Okello Peter"; empty → "Parent". */
export const greetName = (name: string | null | undefined) => (name?.trim() ? name.trim() : "Parent");

export const WA_TEMPLATES = {
  absence: "Dear {parent}, this is {school}. {first} ({class}) was marked ABSENT today, {date}. Please let us know the reason. Thank you.",
  general: "Dear {parent}, greetings from {school}. ",
  applicationInvite: "Dear {parent}, thank you for applying to {school} for {student} ({ref}). We invite {first} for an interview / entrance test on {when}. {note}",
  applicationAdmitted: "Dear {parent}, congratulations! {student} has been admitted to {school} ({class}). Admission number: {adm}. Please contact the school office for the next steps.",
} as const;
