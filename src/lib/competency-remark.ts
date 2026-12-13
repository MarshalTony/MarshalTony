/**
 * Automatic competency remark for one learner × subject × term (S1–S4 report card, "Remark Competency"),
 * from the Activity of Integration chapter scores (out of 3): the level (Outstanding / Moderate / Basic band) and
 * the strongest / weakest chapter by name. Wording varies between learners (stable per learner and subject),
 * so classmates do not all read the same line. Used by "Fill empty remarks" and by the card when no remark was saved.
 */
import { activityAverage, bandFor, type Band } from "./cbc";

export type ChapterScore = { title: string; score: number | null };

const T = {
  high: [
    "Excellent grasp of {best}; keep it up.",
    "Shows outstanding understanding of {best} and applies it well.",
    "Very good work in {best}; explains and applies the ideas confidently.",
    "Outstanding performance in {best}; a good example to others.",
  ],
  highWeak: [
    "Excellent in {best}; a little more practice in {weak}.",
    "Outstanding work in {best}; keep polishing {weak}.",
    "Very good grasp of {best}; can do even better in {weak}.",
  ],
  mid: [
    "Good understanding of {best}; more practice will raise the level.",
    "Fair grasp of {best}; keep practising.",
    "Does well in {best}; aim for more depth.",
  ],
  midWeak: [
    "Good grasp of {best}; needs more practice in {weak}.",
    "Does well in {best} but should revise {weak}.",
    "Fair understanding of {best}; more effort needed in {weak}.",
    "Good effort in {best}; give more attention to {weak}.",
  ],
  low: [
    "Needs more support in {weak}; revise and practise regularly.",
    "Finds {weak} difficult; needs close guidance and practice.",
    "Basic understanding of {weak}; must put in more effort.",
  ],
  lowSome: [
    "Some progress in {best}, but needs more support in {weak}.",
    "Shows effort in {best}; needs more practice in {weak}.",
  ],
};

/** Chapter title as it reads in a sentence: numbering dropped, long titles shortened. */
export function topicPhrase(title: string, max = 40): string {
  let s = title.replace(/^\s*\d+(\.\d+)*\s*[.):-]?\s*/, "").replace(/\s+/g, " ").trim();
  if (s.length > max) s = s.slice(0, max - 1).replace(/[\s,;:]+\S*$/, "") + "…";
  return s;
}

/** Small stable hash so the same learner × subject always gets the same wording. */
export function seedOf(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function autoRemark(chapters: ChapterScore[], bands: Band[], key: string): string | null {
  const scored = chapters.filter((c): c is { title: string; score: number } => c.score !== null && Number.isFinite(c.score));
  if (!scored.length) return null;
  const avg = activityAverage(scored.map((c) => c.score));
  const order = [...bands].sort((a, b) => b.minScore - a.minScore);
  const band = bandFor(avg, bands);
  const rank = band ? order.indexOf(band) : order.length; // 0 = top band
  const level = rank === 0 ? "high" : rank === 1 ? "mid" : "low";
  // Strongest = highest score (first in order on a tie); weakest = lowest (last on a tie).
  let best = scored[0], weak = scored[0];
  for (const c of scored) { if (c.score > best.score) best = c; if (c.score <= weak.score) weak = c; }
  const differ = scored.length > 1 && best.score - weak.score >= 0.5 && best.title !== weak.title;
  const midMin = order[1]?.minScore ?? 1.5;
  const list =
    level === "high" ? (differ && weak.score < (order[0]?.minScore ?? 2.5) ? T.highWeak : T.high)
    : level === "mid" ? (differ ? T.midWeak : T.mid)
    : differ && best.score >= midMin ? T.lowSome : T.low;
  const text = list[seedOf(key) % list.length].replace("{best}", topicPhrase(best.title)).replace("{weak}", topicPhrase(weak.title));
  return text.slice(0, 200);
}
