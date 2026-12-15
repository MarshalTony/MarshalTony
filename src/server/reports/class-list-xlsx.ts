import "server-only";
import ExcelJS from "exceljs";
import { COLUMNS, cellText, listColumns, type ListOptions, type ListStudent } from "./class-list";

/** Excel version of the printable class lists (nominal roll, attendance, mark sheet, parents' contacts): same columns as the PDF. */
export async function renderClassListXlsx(students: ListStudent[], o: ListOptions, schoolName: string): Promise<Buffer> {
  const { cols, blanks } = listColumns(o);
  const visible = cols.filter((c) => c !== "photo"); // pictures only in the PDF
  const headers = ["#", ...visible.map((c) => COLUMNS[c]), ...blanks.map((l, i) => l || (o.layout === "attendance" ? `Day ${i + 1}` : o.layout === "marks" ? `Mark ${i + 1}` : ""))];
  const wb = new ExcelJS.Workbook();
  wb.creator = schoolName;
  const sheetName = ({ nominal: "Nominal roll", attendance: "Attendance", marks: "Mark sheet", contacts: "Parents contacts", photos: "Photos" } as const)[o.layout];
  const ws = wb.addWorksheet(sheetName, {
    pageSetup: { paperSize: 9, orientation: o.landscape ? "landscape" : "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "4:4" },
    views: [{ state: "frozen", ySplit: 4 }],
  });
  const last = headers.length;
  ws.mergeCells(1, 1, 1, last); ws.getCell(1, 1).value = schoolName.toUpperCase();
  ws.getCell(1, 1).font = { bold: true, size: 14 }; ws.getCell(1, 1).alignment = { horizontal: "center" };
  ws.mergeCells(2, 1, 2, last); ws.getCell(2, 1).value = o.title;
  ws.getCell(2, 1).font = { bold: true, size: 12 }; ws.getCell(2, 1).alignment = { horizontal: "center" };
  ws.mergeCells(3, 1, 3, last); ws.getCell(3, 1).value = o.subtitle;
  ws.getCell(3, 1).font = { italic: true, size: 10, color: { argb: "FF555555" } }; ws.getCell(3, 1).alignment = { horizontal: "center" };

  const thin = { style: "thin" as const, color: { argb: "FFBFC7D5" } };
  const border = { top: thin, left: thin, bottom: thin, right: thin };
  const head = ws.getRow(4);
  headers.forEach((h, i) => {
    const c = head.getCell(i + 1);
    c.value = h; c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
    c.alignment = { vertical: "middle", horizontal: i === 0 || i > visible.length ? "center" : "left", wrapText: true };
    c.border = border;
  });
  head.height = 22;

  students.forEach((st, i) => {
    const row = ws.addRow([i + 1, ...visible.map((c) => (c === "dob" ? st.dateOfBirth ?? "" : cellText(st, c))), ...blanks.map(() => "")]);
    row.eachCell({ includeEmpty: true }, (c, n) => {
      c.border = border;
      if (n <= last) c.alignment = { vertical: "middle", horizontal: n === 1 || n > visible.length + 1 ? "center" : "left" };
      if (i % 2) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F6FA" } };
    });
    visible.forEach((c, j) => { if (c === "dob") row.getCell(j + 2).numFmt = "dd/mm/yyyy"; });
    if (o.layout === "attendance" || o.layout === "marks") row.height = 18;
  });

  const boys = students.filter((x) => x.gender === "MALE").length;
  ws.addRow([]);
  const t = ws.addRow([`Total: ${students.length}   ·   Boys: ${boys}   ·   Girls: ${students.length - boys}`]);
  t.getCell(1).font = { bold: true };
  if (o.layout === "nominal" || o.layout === "attendance") ws.addRow(["Class teacher: ______________________   Signature: __________   Date: __________"]);

  // Column widths: # narrow, names wide, blank columns sized for writing by hand.
  const width: Record<string, number> = { adm: 18, name: 30, sex: 6, class: 10, residence: 12, dob: 13, lin: 18, schoolpay: 13, parent: 28, phone: 22, subjects: 40 };
  ws.getColumn(1).width = 5;
  visible.forEach((c, j) => { ws.getColumn(j + 2).width = width[c] ?? 14; });
  blanks.forEach((_, j) => { ws.getColumn(visible.length + 2 + j).width = o.layout === "attendance" ? 7 : 11; });
  return Buffer.from(await wb.xlsx.writeBuffer());
}
