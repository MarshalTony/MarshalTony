/**
 * Student ID card validity: one card for the whole stay — O-Level cards run to the end of S4, A-Level cards to the end
 * of S6 — so promotion needs no reprint. The QR code on the back checks the student's current status.
 */
export const levelRange = (level: string) => (level === "A_LEVEL" ? "S5 – S6" : "S1 – S4");

/** Class number from a class code such as "S3" (null when it has none). */
export const classNumber = (code: string) => { const m = code.match(/\d+/); return m ? Number(m[0]) : null; };

/** 31 December of the year the student should finish their level, counted from the year of issue. */
export function cardValidUntil(classCode: string, level: string, issuedOn: Date): Date {
  const last = level === "A_LEVEL" ? 6 : 4;
  const n = classNumber(classCode) ?? (level === "A_LEVEL" ? 5 : 1);
  const year = issuedOn.getUTCFullYear() + Math.max(0, last - n);
  return new Date(Date.UTC(year, 11, 31));
}

export const CARD_PROBLEMS = { LOST: "lost", DAMAGED: "damaged" } as const;
export type CardProblem = keyof typeof CARD_PROBLEMS;

/** dd/mm/yyyy as printed on the card. */
export const cardDate = (d: Date | null | undefined) =>
  d ? `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}` : "—";

/** Staff ID cards are valid for two years from the date of issue (reprinting does not change this; a replacement starts again). */
export function staffCardValidUntil(issuedOn: Date): Date {
  return new Date(Date.UTC(issuedOn.getUTCFullYear() + 2, issuedOn.getUTCMonth(), issuedOn.getUTCDate()));
}
