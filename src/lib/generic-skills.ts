/**
 * Generic skills (NCDC lower-secondary curriculum) kept in the Comment Bank (CommentTemplate role "SKILL", text
 * "Name – description"). Teachers tap one to add it to a learner's competency remark on Activity scores.
 */
export const SKILL_ROLE = "SKILL";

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

/** Adds "shows <skill>" to a remark: "Good grasp of Cells." + Teamwork → "Good grasp of Cells; shows teamwork skills." */
export function addSkill(remark: string, skillName: string, max = 200): string {
  const phrase = `shows ${skillName.trim().replace(/^./, (c) => c.toLowerCase())}`;
  const base = remark.trim().replace(/[.;,\s]+$/, "");
  if (base.toLowerCase().includes(phrase.toLowerCase())) return remark;
  const out = base ? `${base}; ${phrase}.` : `${phrase.charAt(0).toUpperCase()}${phrase.slice(1)}.`;
  return out.length <= max ? out : remark;
}
