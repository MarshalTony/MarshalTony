/**
 * S5–S6: the combination follows the subjects (owner 2026-12-12: "by changing the student's subjects the combination has to change —
 * Literature, Entrepreneurship and Geography → LEG/ICT, and the stream changes to Arts"). Pure, unit-tested, also used in the browser.
 *
 * A complete choice is 3 principal subjects + Sub-Maths or Sub-ICT (General Paper is taken by everyone and does not tell
 * combinations apart). It matches the combination with exactly those subjects; when none exists, a new one is made with a code
 * from the principals' initials and the subsidiary, e.g. LEG/ICT, HEG/MTC.
 */
export type ComboSubject = { id: string; code: string; name: string; shortName?: string | null; category: string };
export type Category = "ARTS" | "SCIENCES";

const GENERAL_PAPER = "GP";
/** Usual order of the initials in Ugandan combination codes (PCM, PCB, HEG, HEL, HED, MEG, DEA, LEG…). Others follow by name. */
const ORDER = ["A-PHY", "A-CHE", "A-BIO", "A-AGR", "A-MTC", "A-HIS", "A-ECO", "A-LIT", "A-DIV", "A-ENT", "A-GEO", "A-ART"];
/** Initials that are not the first letter of the subject's name. */
const LETTER: Record<string, string> = { "A-ART": "A" };
/** Principal subjects that make a combination a Sciences one (the school's rule since the combination_category migration). */
const SCIENCE = new Set(["A-PHY", "A-CHE", "A-BIO", "A-AGR"]);

export function letterOf(s: ComboSubject): string {
  if (s.shortName && /^[A-Za-z]$/.test(s.shortName.trim())) return s.shortName.trim().toUpperCase();
  if (LETTER[s.code]) return LETTER[s.code];
  return (s.name.match(/[A-Za-z]/)?.[0] ?? s.code.replace(/^A-/, "")[0] ?? "?").toUpperCase();
}

const rank = (s: ComboSubject) => { const i = ORDER.indexOf(s.code); return i < 0 ? ORDER.length : i; };

/** The subjects that identify a combination: the principals and the one subsidiary other than General Paper. */
function identifying(subjects: ComboSubject[]) {
  const principals = subjects.filter((s) => s.category === "PRINCIPAL").sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  const subsidiaries = subjects.filter((s) => s.category === "SUBSIDIARY" && s.code !== GENERAL_PAPER);
  return { principals, subsidiaries };
}

/** Same set of identifying subjects → same key (order does not matter). */
export function combinationKey(subjects: ComboSubject[]): string {
  const { principals, subsidiaries } = identifying(subjects);
  return [...principals, ...subsidiaries].map((s) => s.id).sort().join("|");
}

export type DerivedCombination = { key: string; code: string; name: string; category: Category; principals: ComboSubject[]; subsidiary: ComboSubject };

/** The combination a set of subjects makes, or null when the choice is not complete (3 principals + Sub-Maths or Sub-ICT). */
export function combinationFor(subjects: ComboSubject[]): DerivedCombination | null {
  const { principals, subsidiaries } = identifying(subjects);
  if (principals.length !== 3 || subsidiaries.length !== 1) return null;
  const sub = subsidiaries[0];
  const subCode = sub.code.replace(/^S-/i, "").toUpperCase();
  return {
    key: combinationKey(subjects),
    code: `${principals.map(letterOf).join("")}/${subCode}`,
    name: `${principals.map((p) => p.name).join(", ")} + ${sub.name}`,
    category: principals.some((p) => SCIENCE.has(p.code)) ? "SCIENCES" : "ARTS",
    principals,
    subsidiary: sub,
  };
}

/**
 * The existing combination with exactly these subjects (General Paper ignored), else null.
 * Several matches: the student's current one first, then active ones, then by code.
 */
export function matchCombination<C extends { id: string; code: string; isActive?: boolean; subjectIds: string[] }>(
  chosen: ComboSubject[], combos: C[], subjectsById: Map<string, ComboSubject>, currentId?: string | null,
): C | null {
  const want = combinationKey(chosen);
  if (!want) return null;
  const hits = combos.filter((c) => combinationKey(c.subjectIds.map((id) => subjectsById.get(id)).filter((s): s is ComboSubject => !!s)) === want);
  hits.sort((a, b) => Number(b.id === currentId) - Number(a.id === currentId) || Number(b.isActive !== false) - Number(a.isActive !== false) || a.code.localeCompare(b.code));
  return hits[0] ?? null;
}

/** A code not used by another combination: LEG/ICT, else LEG/ICT-2, LEG/ICT-3… */
export function freeCode(code: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map((c) => c.toUpperCase()));
  if (!used.has(code.toUpperCase())) return code;
  for (let n = 2; ; n++) if (!used.has(`${code}-${n}`.toUpperCase())) return `${code}-${n}`;
}

/**
 * What the subjects mean for the combination, for the screen and the server alike:
 * an existing combination, a new one to create, or none (choice not complete).
 */
export function resolveCombination<C extends { id: string; code: string; isActive?: boolean; subjectIds: string[]; category?: string | null }>(
  chosenIds: string[], combos: C[], subjects: ComboSubject[], currentId?: string | null,
): { kind: "existing"; combo: C; category: Category } | { kind: "new"; derived: DerivedCombination } | { kind: "incomplete" } {
  const byId = new Map(subjects.map((s) => [s.id, s]));
  const chosen = chosenIds.map((id) => byId.get(id)).filter((s): s is ComboSubject => !!s);
  const derived = combinationFor(chosen);
  if (!derived) return { kind: "incomplete" };
  const hit = matchCombination(chosen, combos, byId, currentId);
  if (hit) return { kind: "existing", combo: hit, category: hit.category === "ARTS" || hit.category === "SCIENCES" ? hit.category : derived.category };
  // Same three principals as an existing combination (only the subsidiary differs): keep the school's letters, e.g. BCA → BCA/ICT.
  const principalKey = derived.principals.map((p) => p.id).sort().join("|");
  const sibling = combos.find((c) => c.subjectIds.map((id) => byId.get(id)).filter((x): x is ComboSubject => !!x && x.category === "PRINCIPAL").map((x) => x.id).sort().join("|") === principalKey);
  const letters = sibling ? sibling.code.split("/")[0].trim() : null;
  const code = letters ? `${letters}/${derived.subsidiary.code.replace(/^S-/i, "").toUpperCase()}` : derived.code;
  const category = sibling?.category === "ARTS" || sibling?.category === "SCIENCES" ? sibling.category : derived.category;
  return { kind: "new", derived: { ...derived, code: freeCode(code, combos.map((c) => c.code)), category } };
}
