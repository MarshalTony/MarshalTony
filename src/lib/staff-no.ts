/** Staff numbers in the style of admission numbers: BOHS/ST/<year joined>/<random 4 digits>. */
export const STAFF_NO_PREFIX = "BOHS/ST";

export function formatStaffNo(year: number, digits: number): string {
  return `${STAFF_NO_PREFIX}/${year}/${String(digits).padStart(4, "0")}`;
}

/** True for numbers already in the new style (left alone by "Give everyone a new number"). */
export function isNewStyleStaffNo(no: string): boolean {
  return /^BOHS\/ST\/\d{4}\/\d{4}$/.test(no);
}

/** Random 4-digit number 1000–9999 (never starts with 0, so it is not mistaken for a count). */
export function randomStaffDigits(rand: () => number = Math.random): number {
  return 1000 + Math.floor(rand() * 9000);
}

/** A new random staff number for `year` not in `taken` (null when the year is full). */
export function pickStaffNo(year: number, taken: Set<string>, rand: () => number = Math.random): string | null {
  for (let i = 0; i < 200; i++) {
    const no = formatStaffNo(year, randomStaffDigits(rand));
    if (!taken.has(no)) return no;
  }
  for (let d = 1000; d <= 9999; d++) {
    const no = formatStaffNo(year, d);
    if (!taken.has(no)) return no;
  }
  return null;
}

export function staffNoYear(dateJoined: Date | null | undefined, today = new Date()): number {
  return (dateJoined ?? today).getUTCFullYear();
}
