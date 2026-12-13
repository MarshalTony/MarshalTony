import "server-only";
import React from "react";
import { Image, Text, View, type Branding } from "./pdf-kit";

/**
 * One letterhead and frame for every report card (S1–S4 competency card and S5–S6 card), so they look like
 * they come from the same school: crest left, school details centred, photo right, double rule, title.
 */
const ink = "#000000";
const bold = { fontFamily: "Helvetica-Bold" };

export type CardSchool = { name: string; poBox: string | null; address: string | null; phone: string | null; altPhone: string | null; website: string | null; email: string | null; altEmail: string | null; motto: string | null };

/** Local format as printed on the school's card: +256 772 314 931 → 0772314931 */
const local = (p: string) => p.replace(/\s/g, "").replace(/^\+?256/, "0");

/** Thin rounded border around the whole page (content grows to the bottom). */
export function CardFrame({ children }: { children: React.ReactNode }) {
  return <View style={{ borderWidth: 1, borderColor: ink, borderRadius: 8, padding: 8, flexGrow: 1 }}>{children}</View>;
}

export function CardLetterhead({ b, school, photo, photoSlot = true, title }: { b: Branding; school: CardSchool; photo?: Buffer; photoSlot?: boolean; title: string }) {
  const phones = [school.phone, school.altPhone].filter(Boolean).map((p) => local(p!)).join("/");
  const emails = [school.email, school.altEmail].filter(Boolean).join("/");
  return (
    <View>
      <View style={{ flexDirection: "row" }}>
        <View style={{ width: 90, alignItems: "center", paddingTop: 4 }}>
          {b.logo ? <Image src={b.logo} style={{ width: 80, height: 80, objectFit: "contain" }} /> : null}
        </View>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={[bold, { fontSize: 15, marginBottom: 4 }]}>{school.name.toUpperCase()}</Text>
          {school.poBox || school.address ? <Text style={[bold, { fontSize: 10 }]}>Address: {(school.poBox || school.address)!.toUpperCase()}</Text> : null}
          {phones ? <Text style={[bold, { fontSize: 10 }]}>Tel: {phones}</Text> : null}
          {school.website ? <Text style={[bold, { fontSize: 10 }]}>Website: {school.website}</Text> : null}
          {emails ? <Text style={[bold, { fontSize: 10 }]}>Email: {emails}</Text> : null}
          {school.motto ? <Text style={{ fontSize: 9, marginTop: 3 }}>&quot;{school.motto.toUpperCase()}&quot;</Text> : null}
          <Text style={[bold, { fontSize: 11, marginTop: 7 }]}>{title}</Text>
        </View>
        <View style={{ width: 90, alignItems: "center", paddingTop: 4 }}>
          {photoSlot && photo ? <Image src={photo} style={{ width: 66, height: 78, objectFit: "cover" }} /> : null}
        </View>
      </View>
      <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: ink, height: 3, marginTop: 6 }} />
    </View>
  );
}

/**
 * Small header for a continuation page (page 2 of the S1–S4 card): small crest, school name and the learner's
 * name, admission number, class and term — so a page that gets separated still says whose it is.
 */
export function CardContinuationHeader({ b, schoolName, rows, page }: { b: Branding; schoolName: string; rows: [string, string][]; page: string }) {
  return (
    <View style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {b.logo ? <Image src={b.logo} style={{ width: 30, height: 30, objectFit: "contain", marginRight: 8 }} /> : null}
        <Text style={[bold, { fontSize: 12, flex: 1 }]}>{schoolName.toUpperCase()}</Text>
        <Text style={{ fontSize: 8 }}>{page}</Text>
      </View>
      <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: ink, height: 3, marginTop: 4, marginBottom: 6 }} />
      <View style={{ flexDirection: "row", borderTopWidth: 0.6, borderLeftWidth: 0.6, borderColor: ink }}>
        {rows.map(([label, value]) => (
          <View key={label} style={{ flexGrow: label === "Name" ? 2.2 : 1, flexBasis: 0, borderRightWidth: 0.6, borderBottomWidth: 0.6, borderColor: ink, padding: 3 }}>
            <Text style={{ fontSize: 7.5, color: "#444444" }}>{label}</Text>
            <Text style={[bold, { fontSize: 9.5 }]}>{value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
