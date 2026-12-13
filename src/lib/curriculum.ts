/**
 * Curriculum topics (NCDC lower-secondary syllabus) and coverage: which topics of a term have been assessed by an
 * Activity of Integration chapter. Pure helpers — used by Academics → Curriculum topics, the coverage page and the import.
 */

/** Topic / chapter names compared loosely: case, spaces, leading numbering ("1.", "2)") and trailing full stops ignored. */
export function normTopic(s: string): string {
  return s.toLowerCase().replace(/^\s*(topic\s*)?\d+\s*[.):-]?\s*/, "").replace(/[.\s]+$/, "").replace(/\s+/g, " ").trim();
}

/** "1", "Term 1", "T1", "one" → 1; blank / "any" → null; anything else → "invalid". */
export function parseTerm(v: string | null | undefined): 1 | 2 | 3 | null | "invalid" {
  const s = (v ?? "").trim().toLowerCase();
  if (!s || s === "any" || s === "-" || s === "—" || s === "all") return null;
  const word: Record<string, 1 | 2 | 3> = { one: 1, two: 2, three: 3, i: 1, ii: 2, iii: 3 };
  const m = s.replace(/^term\s*/, "").replace(/^t\s*(?=\d)/, "");
  if (word[m]) return word[m];
  const n = Number(m);
  return n === 1 || n === 2 || n === 3 ? n : "invalid";
}

export const termLabel = (t: number | null) => (t ? `Term ${t}` : "Any term");

export type TopicLite = { id: string; name: string; term: number | null; order: number };
export type ChapterLite = { id: string; title: string; topicId: string | null; scores: number };

export type Coverage = {
  /** Topics set for this term (plus "any term" topics that were assessed this term). */
  planned: { topic: TopicLite; chapter: ChapterLite | null }[];
  assessed: number;
  /** Chapters this term that match no topic of the class & subject. */
  other: ChapterLite[];
};

/** Which topics of `termNo` the term's chapters assess (linked by topicId, or by the same name). */
export function coverage(topics: TopicLite[], chapters: ChapterLite[], termNo: number): Coverage {
  const byId = new Map(topics.map((t) => [t.id, t]));
  const byName = new Map(topics.map((t) => [normTopic(t.name), t]));
  const matched = new Map<string, ChapterLite>();
  const other: ChapterLite[] = [];
  for (const c of chapters) {
    const t = (c.topicId && byId.get(c.topicId)) || byName.get(normTopic(c.title));
    if (!t) other.push(c);
    else if (!matched.has(t.id)) matched.set(t.id, c);
  }
  const planned = topics
    .filter((t) => t.term === termNo || (t.term === null && matched.has(t.id)))
    .sort((a, b) => (a.term ?? 9) - (b.term ?? 9) || a.order - b.order || a.name.localeCompare(b.name))
    .map((topic) => ({ topic, chapter: matched.get(topic.id) ?? null }));
  // Topics of another term assessed early/late still count as assessed — list them too.
  for (const t of topics) if (t.term !== null && t.term !== termNo && matched.has(t.id)) planned.push({ topic: t, chapter: matched.get(t.id)! });
  return { planned, assessed: planned.filter((p) => p.chapter).length, other };
}
