import "server-only";
import React from "react";
import { Document, Page, Text, View, Letterhead, s, C, type Branding } from "./pdf-kit";
import type { Guide } from "@/lib/guides";

/** The built-in PDF font has no arrow glyph: print "→" as "›". */
const pdfText = (t: string) => t.replace(/\s*→\s*/g, " › ");

/** One A4 page per guide: big readable numbered steps, for the staff training meeting. */
export function GuidesDocument({ b, guides, colour, url, support }: { b: Branding; guides: Guide[]; colour: string; url: string; support: string | null }) {
  return (
    <Document title={guides.length === 1 ? `Quick guide — ${guides[0].title}` : "Quick guides"} author={b.name}>
      {guides.map((g) => (
        <Page key={g.key} size="A4" style={[s.page, { fontSize: 11.5, paddingBottom: 40 }]}>
          <Letterhead b={b} />
          <View style={{ backgroundColor: colour, borderRadius: 4, paddingVertical: 7, paddingHorizontal: 10, marginBottom: 10 }}>
            <Text style={{ color: "white", fontSize: 15, fontFamily: "Helvetica-Bold" }}>Quick guide — {g.title}</Text>
            <Text style={{ color: "white", fontSize: 9.5, marginTop: 2 }}>For: {g.who} · System: {url}</Text>
          </View>
          {g.sections.map((sec) => (
            <View key={sec.heading} style={{ marginBottom: 9 }} wrap={false}>
              <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 12, color: colour, marginBottom: 4 }}>{sec.heading}</Text>
              {sec.steps.map((st, i) => (
                <View key={i} style={{ flexDirection: "row", marginBottom: 5 }}>
                  <View style={{ width: 17, height: 17, borderRadius: 9, backgroundColor: colour, alignItems: "center", justifyContent: "center", marginRight: 7, flexShrink: 0 }}>
                    <Text style={{ color: "white", fontSize: 9, fontFamily: "Helvetica-Bold" }}>{i + 1}</Text>
                  </View>
                  <Text style={{ flex: 1, paddingTop: 2 }}>{pdfText(st)}</Text>
                </View>
              ))}
            </View>
          ))}
          <View style={{ marginTop: 4, borderWidth: 1, borderColor: colour, borderRadius: 4, padding: 8, backgroundColor: C.light }} wrap={false}>
            <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 3 }}>Remember</Text>
            {g.remember.map((r, i) => <Text key={i} style={{ marginBottom: 2 }}>•  {pdfText(r)}</Text>)}
          </View>
          <Text style={{ marginTop: 10, textAlign: "center", color: C.grey, fontSize: 9.5 }}>
            Stuck? Press the Help button (?) at the top of any page{support ? `, or call ${support}` : ""}.
          </Text>
        </Page>
      ))}
    </Document>
  );
}
