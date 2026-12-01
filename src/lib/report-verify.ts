/**
 * Report card QR verification: each printed card carries a QR code with a random token; scanning opens
 * /verify/<token>, which shows the official copy recorded when the card was last printed.
 */
export type CardSnapshot = {
  kind: "cbc" | "alevel" | "standard";
  student: { name: string; admissionNo: string; className: string; gender?: string };
  exam: { name: string; term: string; year: string };
  /** Table as printed (first column = subject). */
  columns: string[];
  rows: string[][];
  summary: { label: string; value: string }[];
};

/** Unguessable token for the QR code (128 random bits, URL-safe). */
export function newToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64url");
}

/** The link inside the QR code. */
export function verifyUrl(base: string, token: string) {
  return `${base.replace(/\/+$/, "")}/verify/${token}`;
}

/** Only well-formed tokens are looked up. */
export const isToken = (t: string) => /^[A-Za-z0-9_-]{20,40}$/.test(t);

/** Short code printed under the QR (first 8 characters), for checking by hand. */
export const shortCode = (token: string) => token.slice(0, 8).toUpperCase();
