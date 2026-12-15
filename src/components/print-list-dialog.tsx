"use client";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { FileSpreadsheet, Printer } from "lucide-react";
import { Dialog } from "./ui/dialog";
import { Button } from "./ui/button";
import { Input, Label, Select } from "./ui/input";

const LAYOUTS = [
  { value: "nominal", label: "Nominal roll", hint: "Numbered list with the columns you choose, boys/girls totals and a signature line." },
  { value: "attendance", label: "Attendance / roll-call sheet", hint: "Names with empty boxes to tick for each day (landscape)." },
  { value: "marks", label: "Mark sheet", hint: "Admission no. and names with blank columns for marking on paper." },
  { value: "contacts", label: "Parents' contact list", hint: "Parent / guardian name and phone for each student." },
  { value: "photos", label: "Photo register", hint: "Grid of photos with names — for gates, exams and checking." },
  { value: "idcards", label: "Student ID cards", hint: "Card size 85.6 × 54 mm: front then back for each student — or 8 per A4 sheet." },
] as const;

const COLS = [
  ["photo", "Photo"], ["adm", "Adm. No."], ["name", "Name"], ["sex", "Sex"], ["class", "Class"], ["residence", "Day/Boarding"],
  ["dob", "Date of birth"], ["lin", "LIN"], ["schoolpay", "SchoolPay"], ["parent", "Parent / guardian"], ["phone", "Parent phone"], ["subjects", "Subjects"],
] as const;
const DEFAULT_COLS = ["adm", "name", "sex", "class", "residence"];

type ClassOpt = { id: string; code: string; name: string; streams: { id: string; name: string }[] };

/**
 * "Print list" on Students: a PDF (or Excel file) of the filtered list, in one of the layouts. The class, stream and sex
 * can be chosen here too (they start from the page's filters); the count follows the choices.
 */
export function PrintListDialog({ total, canContacts, canIdCards = false, classes = [] }: { total: number; canContacts: boolean; canIdCards?: boolean; classes?: ClassOpt[] }) {
  const params = useSearchParams();
  const [open, setOpen] = React.useState(false);
  const [classId, setClassId] = React.useState(params.get("classId") ?? "");
  const [streamId, setStreamId] = React.useState(params.get("streamId") ?? "");
  const [gender, setGender] = React.useState(params.get("gender") ?? "");
  const [format, setFormat] = React.useState<"pdf" | "xlsx">("pdf");
  const [count, setCount] = React.useState<{ total: number; boys: number; girls: number } | null>(null);
  // Start from the page's filters each time the window opens.
  React.useEffect(() => {
    if (!open) return;
    setClassId(params.get("classId") ?? ""); setStreamId(params.get("streamId") ?? ""); setGender(params.get("gender") ?? "");
  }, [open, params]);
  const streams = classes.find((c) => c.id === classId)?.streams ?? [];
  const who = React.useMemo(() => {
    const q = new URLSearchParams(params.toString());
    q.delete("page"); q.delete("sort"); q.delete("dir");
    for (const [k, v] of [["classId", classId], ["streamId", streamId], ["gender", gender]] as const) { if (v) q.set(k, v); else q.delete(k); }
    return q;
  }, [params, classId, streamId, gender]);
  React.useEffect(() => {
    if (!open) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/students/count?${who.toString()}`, { signal: ctl.signal }).then((r) => (r.ok ? r.json() : null)).then((j) => setCount(j)).catch(() => {});
    }, 150);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [open, who]);
  const n = count?.total ?? total;
  const [layout, setLayout] = React.useState<string>("nominal");
  const [cols, setCols] = React.useState<string[]>(DEFAULT_COLS);
  const [blank, setBlank] = React.useState("");
  const [labels, setLabels] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [sort, setSort] = React.useState("name");
  const [landscape, setLandscape] = React.useState(false);
  const [sides, setSides] = React.useState("both");
  const [cardLayout, setCardLayout] = React.useState("card");

  const excelOk = layout !== "photos" && layout !== "idcards";
  const asExcel = format === "xlsx" && excelOk;
  const href = React.useMemo(() => {
    const q = new URLSearchParams(who.toString());
    if (layout === "idcards") {
      ["layout", "cols", "blank", "labels", "title", "landscape"].forEach((k) => q.delete(k));
      q.set("sides", sides);
      q.set("layout", cardLayout);
      return `/api/pdf/id-cards?${q.toString()}`;
    }
    q.set("layout", layout);
    if (layout === "nominal") q.set("cols", cols.join(","));
    if ((layout === "attendance" || layout === "marks") && blank) q.set("blank", blank);
    if (labels.trim() && layout !== "contacts" && layout !== "photos") q.set("labels", labels);
    if (title.trim()) q.set("title", title.trim());
    q.set("sort", sort);
    if (landscape) q.set("landscape", "1");
    if (asExcel) q.set("format", "xlsx");
    return `/api/pdf/class-list?${q.toString()}`;
  }, [who, layout, cols, blank, labels, title, sort, landscape, sides, cardLayout, asExcel]);

  const needsContacts = layout === "contacts" || (layout === "nominal" && cols.some((c) => c === "parent" || c === "phone"));
  const toggle = (c: string) => setCols((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : COLS.map(([k]) => k).filter((k) => k === c || cs.includes(k))));

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      wide
      title="Print list"
      description="Choose which students and how the list should look, then open it as a PDF or download it for Excel."
      trigger={<Button variant="outline"><Printer />Print list</Button>}
    >
      <div className="space-y-4">
        <fieldset className="rounded-md border border-slate-200 bg-slate-50 p-3">
          <legend className="px-1 text-sm font-medium">Which students</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="pl-class">Class</Label>
              <Select id="pl-class" value={classId} onChange={(e) => { setClassId(e.target.value); setStreamId(""); }} className="w-full">
                <option value="">All classes</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="pl-stream">Stream</Label>
              <Select id="pl-stream" value={streamId} onChange={(e) => setStreamId(e.target.value)} disabled={!classId} className="w-full">
                <option value="">{classId ? "All streams" : "Choose a class first"}</option>
                {streams.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="pl-sex">Sex</Label>
              <Select id="pl-sex" value={gender} onChange={(e) => setGender(e.target.value)} className="w-full">
                <option value="">Boys and girls</option><option value="MALE">Boys only</option><option value="FEMALE">Girls only</option>
              </Select>
            </div>
          </div>
          <p className="mt-2 text-sm text-slate-700" aria-live="polite">
            <b>{n.toLocaleString()}</b> student{n === 1 ? "" : "s"}{count ? ` — ${count.boys.toLocaleString()} boys, ${count.girls.toLocaleString()} girls` : ""}
            {[...params.keys()].some((k) => !["classId", "streamId", "gender", "page", "sort", "dir"].includes(k)) ? <span className="text-xs text-slate-500"> · other filters on the Students page (search, status…) also apply</span> : null}
          </p>
        </fieldset>
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="mb-1 text-sm font-medium">Layout</legend>
          {LAYOUTS.filter((l) => l.value !== "idcards" || canIdCards).map((l) => (
            <label key={l.value} className={`flex cursor-pointer gap-2 rounded-md border p-2 text-sm ${layout === l.value ? "border-brand-600 bg-brand-50" : "border-slate-200"}`}>
              <input type="radio" name="layout" value={l.value} checked={layout === l.value} onChange={() => setLayout(l.value)} className="mt-0.5" />
              <span><span className="font-medium">{l.label}</span><span className="block text-xs text-slate-500">{l.hint}</span></span>
            </label>
          ))}
        </fieldset>

        {layout === "nominal" && (
          <fieldset>
            <legend className="mb-1 text-sm font-medium">Columns</legend>
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
              {COLS.map(([k, label]) => (
                <label key={k} className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={cols.includes(k)} onChange={() => toggle(k)} />{label}</label>
              ))}
            </div>
          </fieldset>
        )}

        {layout === "idcards" && (
          <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
            <div className="space-y-1">
              <Label htmlFor="pl-cardlayout">Page size</Label>
              <Select id="pl-cardlayout" value={cardLayout} onChange={(e) => setCardLayout(e.target.value)} className="w-full sm:w-80">
                <option value="card">One card per page — 85.6 × 54 mm (card printer)</option>
                <option value="sheet">8 cards per A4 sheet, with cut marks</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="pl-sides">Print</Label>
              <Select id="pl-sides" value={sides} onChange={(e) => setSides(e.target.value)} className="w-full sm:w-80">
                <option value="both">Front and back (double-sided)</option>
                <option value="front">Fronts only</option>
                <option value="back">Backs only</option>
              </Select>
            </div>
            {cardLayout === "card" ? <p className="text-xs text-slate-600">Every page is exactly the size of a card: page 1 is the first student&apos;s front, page 2 its back, then the next student. Print at <b>100% / actual size</b>; on a card printer choose <b>double-sided</b> and the card size <b>CR80</b>.</p> : null}
            {cardLayout === "sheet" && <p className="text-xs text-slate-600">For double-sided printing choose <b>Print on both sides → Flip on long edge</b>, at <b>100% / actual size</b> (not &ldquo;fit to page&rdquo;). Each page of fronts is followed by its backs, already mirrored so they line up. Print one test sheet first. Cards are 85.6 × 54 mm (bank-card size); cut along the corner marks.</p>}
          </div>
        )}
        {layout !== "idcards" && <div className="grid gap-3 sm:grid-cols-2">
          {(layout === "attendance" || layout === "marks") && (
            <div className="space-y-1">
              <Label htmlFor="pl-blank">Number of blank columns</Label>
              <Input id="pl-blank" type="number" min={1} max={layout === "attendance" ? 20 : 10} placeholder={layout === "attendance" ? "12" : "5"} value={blank} onChange={(e) => setBlank(e.target.value)} />
            </div>
          )}
          {layout !== "contacts" && layout !== "photos" && (
            <div className="space-y-1">
              <Label htmlFor="pl-labels">{layout === "nominal" ? "Extra blank columns (optional)" : "Column headings (optional)"}</Label>
              <Input id="pl-labels" placeholder={layout === "attendance" ? "Mon, Tue, Wed…" : layout === "marks" ? "Test 1, Test 2, Project" : "e.g. Fees, Uniform, Signature"} value={labels} onChange={(e) => setLabels(e.target.value)} />
              <p className="text-xs text-slate-500">Separate with commas.</p>
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="pl-title">Title (optional)</Label>
            <Input id="pl-title" placeholder="Made from the filters if left empty" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="pl-sort">Order</Label>
            <Select id="pl-sort" value={sort} onChange={(e) => setSort(e.target.value)} className="w-full">
              <option value="name">By name</option><option value="stream">By class & stream, then name</option><option value="adm">By admission number</option>
            </Select>
          </div>
          {layout !== "attendance" && (
            <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" checked={landscape} onChange={(e) => setLandscape(e.target.checked)} />Landscape page</label>
          )}
        </div>}

        {needsContacts && !canContacts && (
          <p className="rounded border border-amber-200 bg-amber-50 p-2 text-xs text-amber-900">Parents&apos; phone numbers can only be printed by the office, or by a class teacher for their own stream (choose your stream in the filters first).</p>
        )}
        <div className="sticky -bottom-5 -mx-5 -mb-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3">
          <div role="radiogroup" aria-label="File type" className="flex gap-1 rounded-md border border-slate-200 p-1 text-sm">
            {([["pdf", "PDF (to print)"], ["xlsx", "Excel (.xlsx)"]] as const).map(([v, l]) => (
              <label key={v} className={`cursor-pointer rounded px-3 py-1.5 ${format === v && (v === "pdf" || excelOk) ? "bg-brand-600 text-white" : "text-slate-700"} ${v === "xlsx" && !excelOk ? "cursor-not-allowed opacity-40" : ""}`}>
                <input type="radio" name="pl-format" value={v} checked={format === v} disabled={v === "xlsx" && !excelOk} onChange={() => setFormat(v)} className="sr-only" />{l}
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button asChild disabled={n === 0}>
              {asExcel
                ? <a href={href} download onClick={() => setOpen(false)}><FileSpreadsheet />Download Excel</a>
                : <a href={href} target="_blank" rel="noopener" onClick={() => setOpen(false)}><Printer />Open PDF</a>}
            </Button>
          </div>
        </div>
        {asExcel && layout === "nominal" && cols.includes("photo") && <p className="text-xs text-slate-500">Photos are left out of the Excel file — choose PDF to print them.</p>}
        {format === "xlsx" && !excelOk && <p className="text-xs text-slate-500">The photo register and ID cards are pictures, so they come as a PDF only.</p>}
      </div>
    </Dialog>
  );
}
