/**
 * Promote the whole school in one go (pure planning, unit-tested).
 * Every active class moves up one class: S1 → S2, S2 → S3 … The last class of a level (S4, S6) completes
 * school by default; S4 can be set to move on to S5 instead.
 * Streams: same name in the next class (S1 A → S2 A). Into an A-Level class the stream follows the
 * combination's category when that class's streams have one; otherwise the office chooses the stream.
 */
import { pickStream, streamCategory } from "./combination-stream";

export type PlanStream = { id: string; name: string; isActive?: boolean; combinationCategory?: string | null };
export type PlanClass = { id: string; code: string; name: string; order: number; level: string; streams: PlanStream[] };
export type PlanStudent = { id: string; classId: string; streamId: string; category: string | null };
export type PlanOptions = {
  /** Students in the last O-Level class (S4) move on to the first A-Level class (S5) instead of completing. */
  continueToNextLevel?: boolean;
  /** Office's choice of stream in the next class, by the student's current stream id. */
  streamMap?: Record<string, string>;
};

export type StreamRow = {
  fromStreamId: string; fromStreamName: string; count: number;
  /** Students placed by their combination's category (A-Level). */
  byCombination: number;
  /** Students who need a stream chosen (or the default) — 0 when everyone is placed by combination. */
  needStream: number;
  defaultToStreamId: string | null;
  toStreamId: string | null;
};
export type ClassRow = {
  classId: string; className: string; count: number;
  action: "PROMOTE" | "COMPLETE";
  toClassId: string | null; toClassName: string | null;
  /** The last class of its level (S4): the office may send it on to the next level. */
  levelEnd: boolean;
  streams: StreamRow[];
};
export type Move = { studentId: string; fromClassId: string; decision: "PROMOTE" | "COMPLETE"; toClassId: string | null; toStreamId: string | null };
export type Plan = { classes: ClassRow[]; moves: Move[]; problems: string[]; promote: number; complete: number };

/** The next active class up, by order. */
export function nextClass(classes: PlanClass[], cls: PlanClass): PlanClass | null {
  return [...classes].filter((c) => c.order > cls.order).sort((a, b) => a.order - b.order)[0] ?? null;
}

/** Stream in the next class for students of `from` when they are not placed by combination: same name, else same category (A-Level). */
export function defaultStream(from: PlanStream, next: PlanClass): string | null {
  const active = next.streams.filter((s) => s.isActive !== false);
  const same = active.find((s) => s.name.trim().toUpperCase() === from.name.trim().toUpperCase());
  if (same) return same.id;
  if (next.level === "A_LEVEL") return pickStream(active, streamCategory(from), null);
  return null;
}

export function planPromotion(classes: PlanClass[], students: PlanStudent[], opts: PlanOptions = {}): Plan {
  const sorted = [...classes].sort((a, b) => a.order - b.order);
  const map = opts.streamMap ?? {};
  const moves: Move[] = [];
  const problems: string[] = [];
  const rows: ClassRow[] = [];
  for (const cls of sorted) {
    const mine = students.filter((s) => s.classId === cls.id);
    const next = nextClass(sorted, cls);
    const levelEnd = !!next && next.level !== cls.level;
    const goesUp = !!next && (!levelEnd || !!opts.continueToNextLevel);
    const streams: StreamRow[] = [];
    for (const st of [...cls.streams].sort((a, b) => a.name.localeCompare(b.name))) {
      const inStream = mine.filter((s) => s.streamId === st.id);
      if (!inStream.length) continue;
      if (!goesUp || !next) {
        streams.push({ fromStreamId: st.id, fromStreamName: st.name, count: inStream.length, byCombination: 0, needStream: 0, defaultToStreamId: null, toStreamId: null });
        for (const s of inStream) moves.push({ studentId: s.id, fromClassId: cls.id, decision: "COMPLETE", toClassId: null, toStreamId: null });
        continue;
      }
      const activeNext = next.streams.filter((x) => x.isActive !== false);
      const def = defaultStream(st, next);
      const chosen = map[st.id] && activeNext.some((x) => x.id === map[st.id]) ? map[st.id] : def;
      let byCombination = 0, needStream = 0;
      for (const s of inStream) {
        const byCombo = next.level === "A_LEVEL" ? pickStream(activeNext, s.category, null) : null;
        if (byCombo) byCombination++; else needStream++;
        moves.push({ studentId: s.id, fromClassId: cls.id, decision: "PROMOTE", toClassId: next.id, toStreamId: byCombo ?? chosen });
      }
      if (needStream && !chosen) problems.push(`${next.name} has no stream that matches ${cls.name} ${st.name}: choose where ${needStream === 1 ? "its 1 student goes" : `its ${needStream} students go`}.`);
      streams.push({ fromStreamId: st.id, fromStreamName: st.name, count: inStream.length, byCombination, needStream, defaultToStreamId: def, toStreamId: needStream ? chosen : null });
    }
    if (!mine.length) continue;
    rows.push({
      classId: cls.id, className: cls.name, count: mine.length, action: goesUp ? "PROMOTE" : "COMPLETE",
      toClassId: goesUp && next ? next.id : null, toClassName: goesUp && next ? next.name : null, levelEnd, streams,
    });
  }
  return {
    classes: rows, moves, problems,
    promote: moves.filter((m) => m.decision === "PROMOTE").length,
    complete: moves.filter((m) => m.decision === "COMPLETE").length,
  };
}

/** A stable text of the plan; the server hashes it so a run only goes ahead if nothing changed since the preview. */
export function planSignature(moves: Move[]): string {
  return moves.map((m) => `${m.studentId}:${m.decision}:${m.toClassId ?? "-"}:${m.toStreamId ?? "-"}`).sort().join("|");
}

/**
 * Subjects for the new year: A-Level → A-Level keeps the student's own subjects. O-Level gets the next class's
 * compulsory subjects, plus the optional subjects the student chose (optional in this class and still optional next
 * year, e.g. S3 → S4). A subject that was compulsory this year and becomes optional (S2 → S3) is left for the school
 * to choose, as on the one-class Promote page. `fallback` = the class's default subjects (O-Level → A-Level).
 */
export function nextYearSubjects(
  fromLevel: string, toLevel: string, current: string[], fromStatus: Map<string, string>, toStatus: Map<string, string>, fallback: string[],
): string[] {
  if (fromLevel !== toLevel) return [...new Set(fallback)];
  if (toLevel === "A_LEVEL") return [...new Set(current)];
  const compulsory = [...toStatus].filter(([, s]) => s === "COMPULSORY").map(([id]) => id);
  const keep = current.filter((id) => fromStatus.get(id) === "OPTIONAL" && toStatus.get(id) === "OPTIONAL");
  return [...new Set([...compulsory, ...keep])];
}
