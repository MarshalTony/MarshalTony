import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { renderClassListXlsx } from "@/server/reports/class-list-xlsx";
import type { ListStudent } from "@/server/reports/class-list";

const st = (i: number, gender: "MALE" | "FEMALE"): ListStudent => ({
  id: `s${i}`, admissionNo: `ADM/${i}`, name: `Learner ${i}`, gender, cls: "S1 A", residence: "DAY",
  dateOfBirth: new Date("2012-03-04T00:00:00Z"), linNumber: null, schoolPayCode: null, photoFileId: null, parent: `Parent ${i}`, phone: `07000000${i}`, subjects: "",
});
const read = async (buf: Buffer) => { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf as unknown as ArrayBuffer); return wb.worksheets[0]; };
const rowVals = (ws: ExcelJS.Worksheet, n: number) => (ws.getRow(n).values as unknown[]).slice(1);

describe("class list as Excel", () => {
  const students = [st(1, "MALE"), st(2, "FEMALE"), st(3, "MALE")];
  it("nominal roll: chosen columns (no photo), one row per learner, totals", async () => {
    const ws = await read(await renderClassListXlsx(students, { layout: "nominal", title: "NOMINAL ROLL: S1 A", subtitle: "Academic year 2026", columns: ["photo", "adm", "name", "dob"], blank: 0, blankLabels: ["Fees"], landscape: false, generatedBy: "t" }, "Test School"));
    expect(ws.name).toBe("Nominal roll");
    expect(ws.getCell(1, 1).value).toBe("TEST SCHOOL");
    expect(ws.getCell(2, 1).value).toBe("NOMINAL ROLL: S1 A");
    expect(rowVals(ws, 4)).toEqual(["#", "Adm. No.", "Name", "Date of birth", "Fees"]);
    expect(rowVals(ws, 5).slice(0, 3)).toEqual([1, "ADM/1", "Learner 1"]);
    expect(ws.getCell(5, 4).value).toEqual(new Date("2012-03-04T00:00:00Z"));
    const texts = ws.getColumn(1).values.filter((v) => typeof v === "string") as string[];
    expect(texts.some((t) => t.includes("Total: 3") && t.includes("Boys: 2") && t.includes("Girls: 1"))).toBe(true);
  });
  it("attendance: the typed day headings, numbered otherwise", async () => {
    const ws = await read(await renderClassListXlsx(students, { layout: "attendance", title: "ATT", subtitle: "", columns: [], blank: 4, blankLabels: ["Mon", "Tue"], landscape: true, generatedBy: "t" }, "S"));
    expect(ws.name).toBe("Attendance");
    expect(rowVals(ws, 4)).toEqual(["#", "Name", "Sex", "Mon", "Tue", "Day 3", "Day 4"]);
  });
  it("parents' contacts: parent and phone", async () => {
    const ws = await read(await renderClassListXlsx(students, { layout: "contacts", title: "C", subtitle: "", columns: [], blank: 0, blankLabels: [], landscape: false, generatedBy: "t" }, "S"));
    expect(rowVals(ws, 4)).toEqual(["#", "Name", "Class", "Parent / guardian", "Parent phone"]);
    expect(rowVals(ws, 6)).toEqual([2, "Learner 2", "S1 A", "Parent 2", "070000002"]);
  });
});
