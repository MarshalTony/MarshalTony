import "server-only";
import { randomInt } from "node:crypto";
import type { Tx } from "@/lib/db";
import { pickStaffNo, staffNoYear } from "@/lib/staff-no";
import { UserError } from "./action";

const rand = () => randomInt(0, 1_000_000) / 1_000_000;

async function takenFor(tx: Tx, year: number) {
  const rows = await tx.staff.findMany({ where: { staffNo: { startsWith: `BOHS/ST/${year}/` } }, select: { staffNo: true } });
  return new Set(rows.map((r) => r.staffNo));
}

/** Random, unused staff number for someone who joined on `dateJoined` (or this year). */
export async function generateStaffNo(tx: Tx, dateJoined?: Date | null, extraTaken?: Set<string>) {
  const year = staffNoYear(dateJoined);
  const taken = await takenFor(tx, year);
  for (const x of extraTaken ?? []) taken.add(x);
  const no = pickStaffNo(year, taken, rand);
  if (!no) throw new UserError(`No staff numbers left for ${year}.`);
  return no;
}
