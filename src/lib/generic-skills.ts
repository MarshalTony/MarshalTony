/**
 * Generic skills (NCDC lower-secondary curriculum) kept in the Comment Bank (CommentTemplate role "SKILL", text
 * "Name – description"). Teachers tap one to add it to a learner's competency remark on Activity scores.
 */
export const SKILL_ROLE = "SKILL";
/** Ready-made competency remarks teachers pick instead of typing (Comment Bank → Competency remarks). */
export const REMARK_ROLE = "REMARK";

/** Starting list (owner 2026-12-14: "actively participates with others, cooperates well with others etc"). */
export const DEFAULT_REMARKS: string[] = [
  "Actively participates with others.",
  "Cooperates well with others.",
  "Works collaboratively with others in discussions.",
  "Shares ideas confidently in group work.",
  "Communicates ideas clearly.",
  "Listens attentively to others.",
  "Asks relevant questions in class.",
  "Applies knowledge to real-life situations.",
  "Solves problems creatively.",
  "Presents work neatly and carefully.",
  "Completes tasks on time.",
  "Shows leadership in group activities.",
  "Respects the views of others.",
  "Works independently with confidence.",
  "Shows curiosity and interest in learning.",
  "Uses learning materials responsibly.",
  "Needs encouragement to participate in group work.",
  "Needs more practice to build confidence.",
  "Should complete tasks on time.",
  "Needs to pay more attention in class.",
];

/** The school's starting list (owner 2026-12-14). */
export const DEFAULT_SKILLS: [string, string][] = [
  ["Communication skills", "Sharing information clearly through speaking, writing, and listening."],
  ["Teamwork skills", "Working effectively with others to achieve common goals."],
  ["Leadership skills", "Guiding, motivating, and influencing others."],
  ["Problem-solving skills", "Identifying challenges and finding appropriate solutions."],
  ["Time management", "Planning and prioritising tasks to meet deadlines."],
  ["Decision-making skills", "Making informed and appropriate choices."],
  ["Critical thinking", "Analysing information and evaluating different ideas."],
  ["Creativity and innovation", "Generating new ideas and approaches."],
  ["Adaptability", "Adjusting to new situations and changes."],
  ["Interpersonal skills", "Building and maintaining positive relationships."],
  ["Conflict resolution", "Managing disagreements constructively."],
  ["Organisational skills", "Planning, coordinating, and managing activities."],
  ["Self-management", "Taking responsibility for one's actions and performance."],
  ["Digital literacy", "Using computers and digital technologies effectively."],
  ["Research skills", "Collecting, analysing, and interpreting information."],
  ["Negotiation skills", "Reaching mutually acceptable agreements."],
  ["Emotional intelligence", "Understanding and managing emotions."],
  ["Attention to detail", "Performing tasks accurately and carefully."],
  ["Customer service skills", "Responding effectively to people's needs."],
  ["Learning skills", "Acquiring new knowledge and developing new abilities."],
];

export const SEP = " – ";
export const skillText = (name: string, description: string) => (description.trim() ? `${name.trim()}${SEP}${description.trim()}` : name.trim());

/** "Teamwork skills – Working …" → { name, description }. */
export function parseSkill(text: string): { name: string; description: string } {
  const i = text.search(/\s[–-]\s/);
  return i < 0 ? { name: text.trim(), description: "" } : { name: text.slice(0, i).trim(), description: text.slice(i + 3).trim() };
}

/**
 * Adds a picked remark phrase: an empty box gets it as written; otherwise it is joined on with "; "
 * ("Good grasp of Cells." + "Cooperates well with others." → "Good grasp of Cells; cooperates well with others.").
 * Not added twice; left unchanged if the result would pass `max` characters.
 */
export function addPhrase(remark: string, phrase: string, max = 200): string {
  const p = phrase.trim().replace(/[.;,\s]+$/, "");
  if (!p) return remark;
  const base = remark.trim().replace(/[.;,\s]+$/, "");
  if (base.toLowerCase().includes(p.toLowerCase())) return remark;
  const out = base ? `${base}; ${p.charAt(0).toLowerCase()}${p.slice(1)}.` : `${p.charAt(0).toUpperCase()}${p.slice(1)}.`;
  return out.length <= max ? out : remark;
}

/** Adds "shows <skill>" to a remark: "Good grasp of Cells." + Teamwork → "Good grasp of Cells; shows teamwork skills." */
export function addSkill(remark: string, skillName: string, max = 200): string {
  const phrase = `shows ${skillName.trim().replace(/^./, (c) => c.toLowerCase())}`;
  const base = remark.trim().replace(/[.;,\s]+$/, "");
  if (base.toLowerCase().includes(phrase.toLowerCase())) return remark;
  const out = base ? `${base}; ${phrase}.` : `${phrase.charAt(0).toUpperCase()}${phrase.slice(1)}.`;
  return out.length <= max ? out : remark;
}
