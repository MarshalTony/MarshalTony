import "server-only";
import React from "react";
import { Document, Page, Text, View, Image, C, type Branding } from "./pdf-kit";
import { studentName } from "@/lib/utils";
import { cardDate } from "@/lib/id-card";

/** CR80 card: 85.6 × 54 mm. */
export const CARD_W = 242.6, CARD_H = 153;
const PAGE_W = 595.28, PAGE_H = 841.89, COLS = 2, ROWS = 4, GAP_X = 18, GAP_Y = 18;
const LEFT = (PAGE_W - (COLS * CARD_W + (COLS - 1) * GAP_X)) / 2;
const TOP = (PAGE_H - (ROWS * CARD_H + (ROWS - 1) * GAP_Y)) / 2;
export const PER_SHEET = COLS * ROWS;

/** Where card `i` of a sheet sits; the back of a sheet is mirrored left↔right so double-sided printing (flip on long edge) lines up. */
export function slot(i: number, back: boolean) {
  const row = Math.floor(i / COLS), col = i % COLS;
  const c = back ? COLS - 1 - col : col;
  return { left: LEFT + c * (CARD_W + GAP_X), top: TOP + row * (CARD_H + GAP_Y) };
}

export type IdStudent = {
  id: string; firstName: string; lastName: string; otherNames: string | null; admissionNo: string; gender: string; residence: string;
  dateOfBirth: Date | null; linNumber: string | null; photo?: Buffer;
  className: string; streamName: string;
  /** "S1 – S4" / "S5 – S6": the card covers the whole level, so promotion needs no reprint. */
  levelRange: string; issuedAt: Date; validUntil: Date;
  guardian: { name: string; relationship: string; phone: string } | null;
  /** QR code (PNG) and its token, printed on the back for verification. */
  qr?: Buffer; token?: string;
  /** The student's own signature (Students → Signatures), printed above "Holder's signature". */
  signature?: Buffer;
};

const dmy = (d: Date | null) => (d ? `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}` : "—");

function Front({ st, b, band, headSig, bare }: { st: IdStudent; b: Branding; band: string; headSig: Buffer | null; bare?: boolean }) {
  const row = (k: string, v: string) => (
    <View style={{ flexDirection: "row" }}><Text style={{ width: 44, color: C.grey }}>{k}</Text><Text style={{ flex: 1, fontFamily: "Helvetica-Bold" }}>{v}</Text></View>
  );
  return (
    <View style={{ width: CARD_W, height: CARD_H, borderRadius: bare ? 0 : 7, borderWidth: bare ? 0 : 0.8, borderColor: band, overflow: "hidden", backgroundColor: "#ffffff" }}>
      {/* Faint crest behind the details (like the back), drawn first so everything prints over it. */}
      {b.logo ? <View style={{ position: "absolute", top: 34, left: (CARD_W - 104) / 2, width: 104, height: 104, opacity: 0.07 }}><Image src={b.logo} style={{ width: 104, height: 104, objectFit: "contain" }} /></View> : null}
      {/* Header: crest and school name centred (owner 2026-12-02). */}
      <View style={{ backgroundColor: band, height: 30, paddingHorizontal: 6, flexDirection: "row", alignItems: "center", justifyContent: "center" }}>
        {b.logo ? <View style={{ width: 24, height: 24, backgroundColor: "#ffffff", borderRadius: 3, alignItems: "center", justifyContent: "center", marginRight: 5, flexShrink: 0 }}><Image src={b.logo} style={{ width: 21, height: 21, objectFit: "contain" }} /></View> : null}
        <View style={{ alignItems: "center" }}>
          <Text style={{ color: "#ffffff", fontSize: 8.6, fontFamily: "Helvetica-Bold", textAlign: "center" }}>{b.name.toUpperCase()}</Text>
          <Text style={{ color: "#ffffff", fontSize: 6, opacity: 0.85, textAlign: "center" }}>STUDENT IDENTITY CARD</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", paddingHorizontal: 7, paddingTop: 5, gap: 7 }}>
        <View style={{ width: 58, height: 70, borderWidth: 0.6, borderColor: C.line, alignItems: "center", justifyContent: "center", backgroundColor: "#f8fafc" }}>
          {st.photo ? <Image src={st.photo} style={{ width: 57, height: 69, objectFit: "cover" }} /> : <Text style={{ fontSize: 6, color: C.grey }}>PHOTO</Text>}
        </View>
        <View style={{ flex: 1, fontSize: 6.8, gap: 1.6 }}>
          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 8.6, marginBottom: 1 }}>{studentName(st).toUpperCase()}</Text>
          {row("Adm. No.", st.admissionNo)}
          {row("Class", st.levelRange)}
          {row("Sex", st.gender === "MALE" ? "Male" : "Female")}
          {row("Status", st.residence === "DAY" ? "Day scholar" : "Boarder")}
          {row("Born", dmy(st.dateOfBirth))}
          {st.linNumber ? row("LIN", st.linNumber) : null}
        </View>
      </View>
      <View style={{ position: "absolute", left: 7, right: 7, bottom: 6, flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <View style={{ borderBottomWidth: 0.5, borderBottomColor: "#475569", height: 14, justifyContent: "flex-end", alignItems: "center" }}>
            {st.signature ? <Image src={st.signature} style={{ height: 16, maxWidth: 70, objectFit: "contain", marginBottom: -3 }} /> : null}
          </View>
          <Text style={{ fontSize: 5.6, color: C.grey, marginTop: 1.5 }}>Holder&apos;s signature</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ borderBottomWidth: 0.5, borderBottomColor: "#475569", height: 14, justifyContent: "flex-end", alignItems: "center" }}>
            {headSig ? <Image src={headSig} style={{ height: 16, maxWidth: 70, objectFit: "contain", marginBottom: -3 }} /> : null}
          </View>
          <Text style={{ fontSize: 5.6, color: C.grey, marginTop: 1.5 }}>Issuing officer: Headteacher</Text>
        </View>
        <View style={{ width: 56, alignItems: "flex-end", justifyContent: "flex-end" }}>
          <Text style={{ fontSize: 5.2, color: C.grey }}>Issued <Text style={{ fontFamily: "Helvetica-Bold", color: "#0f172a" }}>{cardDate(st.issuedAt)}</Text></Text>
          <Text style={{ fontSize: 5.4, color: C.grey, marginTop: 1 }}>Valid until</Text>
          <Text style={{ fontSize: 6.4, fontFamily: "Helvetica-Bold" }}>{cardDate(st.validUntil)}</Text>
        </View>
      </View>
    </View>
  );
}

function Back({ st, b, band, school, bare }: { st: IdStudent; b: Branding; band: string; school: { poBox: string | null; address: string | null; phone: string | null; email: string | null; website: string | null }; bare?: boolean }) {
  const rules = [
    "Valid only while the holder is a current student of the school — scan the QR code to confirm.",
    "This card is the property of the school and must be carried at all times while at school.",
    "It is not transferable. Lending it to anyone else is a serious offence.",
    "Loss of the card must be reported to the school office immediately.",
    "The card must be returned to the school when the holder leaves.",
  ];
  return (
    <View style={{ width: CARD_W, height: CARD_H, borderRadius: bare ? 0 : 7, borderWidth: bare ? 0 : 0.8, borderColor: band, overflow: "hidden", backgroundColor: "#ffffff" }}>
      {b.logo ? <View style={{ position: "absolute", top: 22, left: (CARD_W - 110) / 2, width: 110, height: 110, opacity: 0.07 }}><Image src={b.logo} style={{ width: 110, height: 110, objectFit: "contain" }} /></View> : null}
      <View style={{ backgroundColor: band, height: 5 }} />
      <View style={{ paddingHorizontal: 9, paddingTop: 6, gap: 4 }}>
        <Text style={{ fontSize: 6, textAlign: "center", color: C.grey }}>Holder: <Text style={{ fontFamily: "Helvetica-Bold", color: "#0f172a" }}>{studentName(st).toUpperCase()}</Text> · {st.admissionNo}</Text>
        <Text style={{ fontSize: 7, fontFamily: "Helvetica-Bold", textAlign: "center" }}>TERMS OF USE</Text>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <View style={{ flex: 1, gap: 1.6 }}>
            {rules.map((r, i) => (
              <View key={i} style={{ flexDirection: "row" }}><Text style={{ width: 8, fontSize: 6 }}>{i + 1}.</Text><Text style={{ flex: 1, fontSize: 6 }}>{r}</Text></View>
            ))}
          </View>
          {st.qr ? (
            <View style={{ width: 52, alignItems: "center" }}>
              <Image src={st.qr} style={{ width: 48, height: 48 }} />
              <Text style={{ fontSize: 5, fontFamily: "Helvetica-Bold", marginTop: 1 }}>Scan to verify</Text>
            </View>
          ) : null}
        </View>
        <View style={{ borderTopWidth: 0.4, borderTopColor: C.line, paddingTop: 3, flexDirection: "row" }}>
          <Text style={{ fontSize: 6, color: C.grey, width: 62 }}>Emergency contact</Text>
          <Text style={{ fontSize: 6.4, flex: 1, fontFamily: "Helvetica-Bold" }}>{st.guardian ? `${st.guardian.name} (${st.guardian.relationship}) · ${st.guardian.phone}` : "________________________________"}</Text>
        </View>
      </View>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: band, paddingVertical: 4, paddingHorizontal: 8 }}>
        <Text style={{ color: "#ffffff", fontSize: 6.2, fontFamily: "Helvetica-Bold", textAlign: "center" }}>IF FOUND, PLEASE RETURN TO {b.name.toUpperCase()}</Text>
        <Text style={{ color: "#ffffff", fontSize: 5.8, textAlign: "center" }}>{[school.poBox, school.address].filter(Boolean).join(", ")}</Text>
        <Text style={{ color: "#ffffff", fontSize: 5.8, textAlign: "center" }}>{[school.phone, school.email, school.website].filter(Boolean).join(" · ")}</Text>
      </View>
    </View>
  );
}

/** Thin corner marks around a card position, to guide cutting. */
export function CutMarks({ left, top }: { left: number; top: number }) {
  const m = 6, o = 3, st = { position: "absolute" as const, backgroundColor: "#9ca3af" };
  const corners = [[left, top], [left + CARD_W, top], [left, top + CARD_H], [left + CARD_W, top + CARD_H]];
  return (
    <>
      {corners.map(([x, y], i) => (
        <React.Fragment key={i}>
          <View style={{ ...st, left: x + (x === left ? -o - m : o), top: y - 0.2, width: m, height: 0.4 }} />
          <View style={{ ...st, left: x - 0.2, top: y + (y === top ? -o - m : o), width: 0.4, height: m }} />
        </React.Fragment>
      ))}
    </>
  );
}

/** One card: its front and back, each drawn plain (`bare` = card-size page) or with a border (on an A4 sheet). */
export type CardFaces = { id: string; front: (bare: boolean) => React.ReactElement; back: (bare: boolean) => React.ReactElement };

/**
 * Any ID cards (students or staff). layout=card: every page exactly 85.6 × 54 mm — front, then back, then the next card;
 * layout=sheet: 8 per A4 with cut marks, each page of fronts followed by its backs mirrored for long-edge duplex.
 */
export function CardsDocument({ title, cards, sides, layout = "card" }: { title: string; cards: CardFaces[]; sides: "both" | "front" | "back"; layout?: "card" | "sheet" }) {
  if (layout === "card") {
    const pg = (key: string, child: React.ReactElement) => <Page key={key} size={[CARD_W, CARD_H]} style={{ margin: 0, padding: 0 }}>{child}</Page>;
    return (
      <Document title={title}>
        {cards.flatMap((c) => [
          ...(sides !== "back" ? [pg(`f${c.id}`, c.front(true))] : []),
          ...(sides !== "front" ? [pg(`b${c.id}`, c.back(true))] : []),
        ])}
      </Document>
    );
  }
  const sheets: CardFaces[][] = [];
  for (let i = 0; i < cards.length; i += PER_SHEET) sheets.push(cards.slice(i, i + PER_SHEET));
  const page = (list: CardFaces[], back: boolean, key: string) => (
    <Page key={key} size="A4" style={{ position: "relative" }}>
      {list.map((c, i) => {
        const s = slot(i, back);
        return (
          <React.Fragment key={c.id}>
            <CutMarks left={s.left} top={s.top} />
            <View style={{ position: "absolute", left: s.left, top: s.top }}>{back ? c.back(false) : c.front(false)}</View>
          </React.Fragment>
        );
      })}
      <Text style={{ position: "absolute", bottom: 18, left: 0, right: 0, textAlign: "center", fontSize: 7, color: "#9ca3af" }}>
        {back ? "BACK — print on the reverse of the front sheet (double-sided: flip on long edge)" : sides === "both" ? "FRONT — the next page is the back of these cards" : "FRONT"}
      </Text>
    </Page>
  );
  return (
    <Document title={title}>
      {sheets.flatMap((list, n) => [
        ...(sides !== "back" ? [page(list, false, `f${n}`)] : []),
        ...(sides !== "front" ? [page(list, true, `b${n}`)] : []),
      ])}
    </Document>
  );
}

/** Student ID cards. */
export function IdCardsDocument({ students, b, band, school, sides, headSig, layout = "card" }: {
  students: IdStudent[]; b: Branding; band: string; headSig: Buffer | null;
  school: { poBox: string | null; address: string | null; phone: string | null; email: string | null; website: string | null };
  sides: "both" | "front" | "back";
  layout?: "card" | "sheet";
}) {
  return (
    <CardsDocument title="Student ID cards" sides={sides} layout={layout} cards={students.map((st) => ({
      id: st.id,
      front: (bare) => <Front st={st} b={b} band={band} headSig={headSig} bare={bare} />,
      back: (bare) => <Back st={st} b={b} band={band} school={school} bare={bare} />,
    }))} />
  );
}
