import "server-only";
import { prisma } from "@/lib/db";
import { aLevelGradingOf, type ALevelGrading, type PaperBand } from "@/lib/uace";
import { scaleFor } from "@/lib/exams/engine";
import { loadScales } from "./results";

/** Settings → Grading: how S5–S6 subjects are graded (stored in SchoolSetting.reportTemplate.aLevelGrading). */
export async function aLevelGrading(): Promise<ALevelGrading> {
  const s = await prisma.schoolSetting.findUnique({ where: { id: 1 }, select: { reportTemplate: true } });
  return aLevelGradingOf(s?.reportTemplate);
}

/** The default A-Level Principal and Subsidiary scales (percentage method). */
export async function aLevelSubjectScales(): Promise<{ principal: PaperBand[]; subsidiary: PaperBand[] }> {
  const scales = await loadScales("A_LEVEL");
  return { principal: scaleFor("PRINCIPAL", scales)?.bands ?? [], subsidiary: scaleFor("SUBSIDIARY", scales)?.bands ?? [] };
}
