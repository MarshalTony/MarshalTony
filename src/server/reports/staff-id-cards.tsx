import "server-only";
import React from "react";
import { Text, View, Image, C, type Branding } from "./pdf-kit";
import { CARD_H, CARD_W, CardsDocument } from "./id-cards";
import { cardDate } from "@/lib/id-card";

export type IdStaff = {
  id: string; firstName: string; lastName: string; otherNames: string | null; staffNo: string; gender: string;
  designation: string; department: string | null; phone: string | null; photo?: Buffer;
  issuedAt: Date; validUntil: Date; qr?: Buffer;
};
type School = { poBox: string | null; address: string | null; phone: string | null; email: string | null; website: string | null };
const fullName = (s: IdStaff) => [s.lastName, s.firstName, s.otherNames].filter(Boolean).join(" ").toUpperCase();

function StaffFront({ s, b, band, headSig, bare }: { s: IdStaff; b: Branding; band: string; headSig: Buffer | null; bare: boolean }) {
  const row = (k: string, v: string) => (
    <View style={{ flexDirection: "row" }}><Text style={{ width: 44, color: C.grey }}>{k}</Text><Text style={{ flex: 1, fontFamily: "Helvetica-Bold" }}>{v}</Text></View>
  );
  return (
    <View style={{ width: CARD_W, height: CARD_H, borderRadius: bare ? 0 : 7, borderWidth: bare ? 0 : 0.8, borderColor: band, overflow: "hidden", backgroundColor: "#ffffff" }}>
      <View style={{ backgroundColor: band, height: 30, paddingHorizontal: 6, flexDirection: "row", alignItems: "center" }}>
        {b.logo ? <View style={{ width: 24, height: 24, backgroundColor: "#ffffff", borderRadius: 3, alignItems: "center", justifyContent: "center", marginRight: 5 }}><Image src={b.logo} style={{ width: 21, height: 21, objectFit: "contain" }} /></View> : null}
        <View style={{ flex: 1 }}>
          <Text style={{ color: "#ffffff", fontSize: 8.6, fontFamily: "Helvetica-Bold" }}>{b.name.toUpperCase()}</Text>
          <Text style={{ color: "#ffffff", fontSize: 6, opacity: 0.85 }}>STAFF IDENTITY CARD</Text>
        </View>
      </View>
      <View style={{ flexDirection: "row", paddingHorizontal: 7, paddingTop: 5, gap: 7 }}>
        <View style={{ width: 58, height: 70, borderWidth: 0.6, borderColor: C.line, alignItems: "center", justifyContent: "center", backgroundColor: "#f8fafc" }}>
          {s.photo ? <Image src={s.photo} style={{ width: 57, height: 69, objectFit: "cover" }} /> : <Text style={{ fontSize: 6, color: C.grey }}>PHOTO</Text>}
        </View>
        <View style={{ flex: 1, fontSize: 6.8, gap: 1.6 }}>
          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 8.6, marginBottom: 1 }}>{fullName(s)}</Text>
          {row("Staff No.", s.staffNo)}
          {row("Position", s.designation)}
          {s.department ? row("Dept.", s.department) : null}
          {row("Sex", s.gender === "MALE" ? "Male" : "Female")}
        </View>
      </View>
      <View style={{ position: "absolute", left: 7, right: 7, bottom: 6, flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <View style={{ borderBottomWidth: 0.5, borderBottomColor: "#475569", height: 14 }} />
          <Text style={{ fontSize: 5.6, color: C.grey, marginTop: 1.5 }}>Holder&apos;s signature</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ borderBottomWidth: 0.5, borderBottomColor: "#475569", height: 14, justifyContent: "flex-end", alignItems: "center" }}>
            {headSig ? <Image src={headSig} style={{ height: 16, maxWidth: 70, objectFit: "contain", marginBottom: -3 }} /> : null}
          </View>
          <Text style={{ fontSize: 5.6, color: C.grey, marginTop: 1.5 }}>Issuing officer: Headteacher</Text>
        </View>
        <View style={{ width: 56, alignItems: "flex-end", justifyContent: "flex-end" }}>
          <Text style={{ fontSize: 5.2, color: C.grey }}>Issued <Text style={{ fontFamily: "Helvetica-Bold", color: "#0f172a" }}>{cardDate(s.issuedAt)}</Text></Text>
          <Text style={{ fontSize: 5.4, color: C.grey, marginTop: 1 }}>Valid until</Text>
          <Text style={{ fontSize: 6.4, fontFamily: "Helvetica-Bold" }}>{cardDate(s.validUntil)}</Text>
        </View>
      </View>
    </View>
  );
}

function StaffBack({ s, b, band, school, bare }: { s: IdStaff; b: Branding; band: string; school: School; bare: boolean }) {
  const rules = [
    "Valid only while the holder works at the school — scan the QR code to confirm.",
    "This card is the property of the school and must be worn or carried while on duty.",
    "It is not transferable. Lending it to anyone else is a serious offence.",
    "Loss must be reported to the school office immediately.",
    "The card must be returned when the holder leaves the school's service.",
  ];
  return (
    <View style={{ width: CARD_W, height: CARD_H, borderRadius: bare ? 0 : 7, borderWidth: bare ? 0 : 0.8, borderColor: band, overflow: "hidden", backgroundColor: "#ffffff" }}>
      {b.logo ? <View style={{ position: "absolute", top: 22, left: (CARD_W - 110) / 2, width: 110, height: 110, opacity: 0.07 }}><Image src={b.logo} style={{ width: 110, height: 110, objectFit: "contain" }} /></View> : null}
      <View style={{ backgroundColor: band, height: 5 }} />
      <View style={{ paddingHorizontal: 9, paddingTop: 6, gap: 4 }}>
        <Text style={{ fontSize: 6, textAlign: "center", color: C.grey }}>Holder: <Text style={{ fontFamily: "Helvetica-Bold", color: "#0f172a" }}>{fullName(s)}</Text> · {s.staffNo}</Text>
        <Text style={{ fontSize: 7, fontFamily: "Helvetica-Bold", textAlign: "center" }}>TERMS OF USE</Text>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <View style={{ flex: 1, gap: 1.6 }}>
            {rules.map((r, i) => (
              <View key={i} style={{ flexDirection: "row" }}><Text style={{ width: 8, fontSize: 6 }}>{i + 1}.</Text><Text style={{ flex: 1, fontSize: 6 }}>{r}</Text></View>
            ))}
          </View>
          {s.qr ? (
            <View style={{ width: 52, alignItems: "center" }}>
              <Image src={s.qr} style={{ width: 48, height: 48 }} />
              <Text style={{ fontSize: 5, fontFamily: "Helvetica-Bold", marginTop: 1 }}>Scan to verify</Text>
            </View>
          ) : null}
        </View>
        {s.phone ? (
          <View style={{ borderTopWidth: 0.4, borderTopColor: C.line, paddingTop: 3, flexDirection: "row" }}>
            <Text style={{ fontSize: 6, color: C.grey, width: 62 }}>Holder&apos;s phone</Text>
            <Text style={{ fontSize: 6.4, flex: 1, fontFamily: "Helvetica-Bold" }}>{s.phone}</Text>
          </View>
        ) : null}
      </View>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: band, paddingVertical: 4, paddingHorizontal: 8 }}>
        <Text style={{ color: "#ffffff", fontSize: 6.2, fontFamily: "Helvetica-Bold", textAlign: "center" }}>IF FOUND, PLEASE RETURN TO {b.name.toUpperCase()}</Text>
        <Text style={{ color: "#ffffff", fontSize: 5.8, textAlign: "center" }}>{[school.poBox, school.address].filter(Boolean).join(", ")}</Text>
        <Text style={{ color: "#ffffff", fontSize: 5.8, textAlign: "center" }}>{[school.phone, school.email, school.website].filter(Boolean).join(" · ")}</Text>
      </View>
    </View>
  );
}

/** Staff ID cards — same sizes and printing options as student cards. */
export function StaffIdCardsDocument({ staff, b, band, school, sides, headSig, layout = "card" }: {
  staff: IdStaff[]; b: Branding; band: string; school: School; headSig: Buffer | null; sides: "both" | "front" | "back"; layout?: "card" | "sheet";
}) {
  return (
    <CardsDocument title="Staff ID cards" sides={sides} layout={layout} cards={staff.map((s) => ({
      id: s.id,
      front: (bare) => <StaffFront s={s} b={b} band={band} headSig={headSig} bare={bare} />,
      back: (bare) => <StaffBack s={s} b={b} band={band} school={school} bare={bare} />,
    }))} />
  );
}
