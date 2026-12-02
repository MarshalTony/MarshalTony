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

/** One ID card record (student or staff). */
export type CardRow = { timesIssued: number; cancelledAt: Date | null; cancelReason: string | null; validUntil: Date | null; firstIssuedAt: Date };
/** OK = holds a printed, valid card; NEVER = never printed; REPLACE = last card lost/damaged; EXPIRED = card past its validity. */
export type CardNeed = "OK" | "NEVER" | "REPLACE" | "EXPIRED";

export const isExpired = (validUntil: Date | null, todayIso: string) => !!validUntil && validUntil.toISOString().slice(0, 10) < todayIso;

/** Does this person need a (new) card? `rows` = all their card records, any order. */
export function cardNeed(rows: CardRow[], todayIso: string): { need: CardNeed; current: CardRow | null; last: CardRow | null } {
  const sorted = [...rows].sort((a, b) => b.firstIssuedAt.getTime() - a.firstIssuedAt.getTime());
  const current = sorted.find((r) => !r.cancelledAt && r.timesIssued > 0) ?? null;
  const last = sorted.find((r) => r.timesIssued > 0) ?? null;
  if (current) return { need: isExpired(current.validUntil, todayIso) ? "EXPIRED" : "OK", current, last };
  if (last?.cancelledAt) return { need: last.cancelReason === "EXPIRED" ? "EXPIRED" : "REPLACE", current: null, last };
  return { need: "NEVER", current: null, last };
}

export const CARD_NEED_LABEL: Record<CardNeed, string> = { OK: "Valid card", NEVER: "Never printed", REPLACE: "Lost / damaged — replace", EXPIRED: "Expired" };

/** Why an old card was cancelled, for profiles and the QR check. */
export function cancelledLabel(reason: string | null): string {
  return reason === "LOST" ? "reported lost" : reason === "EXPIRED" ? "expired (replaced by a new card)" : "reported damaged";
}
