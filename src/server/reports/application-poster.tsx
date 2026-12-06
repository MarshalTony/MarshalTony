import "server-only";
import React from "react";
import QRCode from "qrcode";
import sharp from "sharp";
import { getSchool } from "../school";
import { applicationSettings } from "../applications";
import { siteUrl } from "./verify";
import { loadBranding, Document, Page, Text, View, Image } from "./pdf-kit";
import { brandScale } from "@/lib/theme";
import { fmtDate } from "@/lib/utils";

/** Everything the admissions poster shows — always the current settings (Students → Online applications). */
export async function posterData() {
  const [school, settings, b] = await Promise.all([getSchool(), applicationSettings(), loadBranding()]);
  const url = `${siteUrl().replace(/\/$/, "")}/apply`;
  const qr = await QRCode.toBuffer(url, { errorCorrectionLevel: "M", margin: 1, width: 600, color: { dark: "#0f172a", light: "#ffffff" } });
  const logo = b.logo ? await sharp(b.logo).resize(360, 360, { fit: "inside" }).png().toBuffer().catch(() => null) : null;
  const colours = brandScale(school.themeColor);
  return {
    name: school.name, motto: school.motto, phone: school.phone, altPhone: school.altPhone, email: school.email,
    postal: [school.poBox, school.address].filter(Boolean).join(", "),
    year: settings.entryYear, closes: settings.applicationsCloseOn ? fmtDate(settings.applicationsCloseOn) : null,
    note: settings.applicationsNote, open: settings.accepting,
    url, shortUrl: url.replace(/^https?:\/\//, ""), qr, logo,
    dark: colours[900], main: colours[700], light: colours[50], accent: colours[500],
  };
}
export type Poster = Awaited<ReturnType<typeof posterData>>;

/** Poppins (SIL OFL, files in ./fonts) for the picture — next/og has only one regular font built in. */
export async function posterFonts() {
  const { readFile } = await import("node:fs/promises");
  const path = await import("node:path");
  const dir = path.join(process.cwd(), "src/server/reports/fonts");
  const f = (n: string) => readFile(path.join(dir, `poppins-latin-${n}.woff`));
  const [r, i, b, x] = await Promise.all([f("400-normal"), f("400-italic"), f("700-normal"), f("800-normal")]);
  return [
    { name: "Poppins", data: r, weight: 400 as const, style: "normal" as const },
    { name: "Poppins", data: i, weight: 400 as const, style: "italic" as const },
    { name: "Poppins", data: b, weight: 700 as const, style: "normal" as const },
    { name: "Poppins", data: x, weight: 800 as const, style: "normal" as const },
  ];
}

const dataUrl = (b: Buffer) => `data:image/png;base64,${b.toString("base64")}`;

/** Square-ish social picture (1080 × 1350) for WhatsApp / Facebook — rendered by next/og (flexbox only). */
export function PosterImage({ p }: { p: Poster }) {
  const row = { display: "flex" } as const;
  return (
    <div style={{ width: 1080, height: 1350, display: "flex", flexDirection: "column", background: "#ffffff", fontFamily: "Poppins" }}>
      <div style={{ ...row, flexDirection: "column", alignItems: "center", background: p.dark, color: "#fff", padding: "36px 48px 30px" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img */}
        {p.logo ? <div style={{ ...row, background: "#fff", borderRadius: 24, padding: 14 }}><img src={dataUrl(p.logo)} width={130} height={130} style={{ objectFit: "contain" }} /></div> : null}
        <div style={{ ...row, fontSize: 52, fontWeight: 800, marginTop: 16, textAlign: "center" }}>{p.name.toUpperCase()}</div>
        {p.motto ? <div style={{ ...row, fontSize: 28, fontStyle: "italic", opacity: 0.85, marginTop: 6 }}>&ldquo;{p.motto}&rdquo;</div> : null}
      </div>
      <div style={{ ...row, flexDirection: "column", alignItems: "center", padding: "30px 60px 0" }}>
        <div style={{ ...row, background: p.accent, color: "#fff", fontSize: 30, fontWeight: 700, padding: "10px 28px", borderRadius: 40, letterSpacing: 2 }}>ADMISSIONS OPEN · {p.year}</div>
        <div style={{ ...row, fontSize: 64, fontWeight: 800, color: p.dark, marginTop: 16, textAlign: "center" }}>Senior One &amp; Senior Five</div>
        <div style={{ ...row, fontSize: 32, color: "#334155", marginTop: 8 }}>Day &amp; Boarding · Apply online in 10 minutes</div>
      </div>
      <div style={{ ...row, alignItems: "center", gap: 44, padding: "30px 70px 0" }}>
        <div style={{ ...row, flexDirection: "column", alignItems: "center", background: p.light, borderRadius: 28, padding: 22 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img */}
          <img src={dataUrl(p.qr)} width={310} height={310} />
          <div style={{ ...row, fontSize: 26, fontWeight: 700, color: p.dark, marginTop: 10 }}>Scan to apply</div>
        </div>
        <div style={{ ...row, flexDirection: "column", flex: 1, fontSize: 30, color: "#0f172a" }}>
          <div style={{ ...row, fontSize: 34, fontWeight: 800, color: p.main, marginBottom: 14 }}>How to apply</div>
          <div style={{ ...row, marginBottom: 10 }}>1. Scan the code or open</div>
          <div style={{ ...row, fontWeight: 800, color: p.dark, marginBottom: 16, fontSize: 32 }}>{p.shortUrl}</div>
          <div style={{ ...row, marginBottom: 10 }}>2. Fill in the child&apos;s details</div>
          <div style={{ ...row, marginBottom: 10 }}>3. Add a passport photo and the</div>
          <div style={{ ...row, marginBottom: 10, paddingLeft: 34 }}>PLE (S1) / UCE (S5) results slip</div>
          <div style={{ ...row }}>4. The school will call you</div>
        </div>
      </div>
      <div style={{ ...row, flexDirection: "column", alignItems: "center", padding: "24px 70px 0", fontSize: 26, color: "#334155", textAlign: "center" }}>
        {p.closes ? <div style={{ ...row, fontWeight: 700, color: "#b91c1c" }}>Closing date: {p.closes}</div> : null}
        {p.note ? <div style={{ ...row, marginTop: 8, maxWidth: 940, justifyContent: "center", textAlign: "center" }}>{p.note.length > 150 ? `${p.note.slice(0, 147).trimEnd()}…` : p.note}</div> : null}
      </div>
      <div style={{ ...row, flex: 1 }} />
      <div style={{ ...row, flexDirection: "column", alignItems: "center", background: p.main, color: "#fff", padding: "22px 40px", fontSize: 28, flexShrink: 0 }}>
        <div style={{ ...row }}>Enquiries: {[p.phone, p.altPhone].filter(Boolean).join(" · ")}</div>
        <div style={{ ...row, opacity: 0.9, fontSize: 24, marginTop: 4 }}>{[p.postal, p.email].filter(Boolean).join(" · ")}</div>
      </div>
    </div>
  );
}

/** A4 poster for printing (notice boards, churches, primary schools). */
export function PosterDocument({ p }: { p: Poster }) {
  return (
    <Document title={`Admissions ${p.year} — ${p.name}`} author={p.name}>
      <Page size="A4" style={{ fontFamily: "Helvetica", color: "#0f172a", flexDirection: "column" }} wrap={false}>
        <View style={{ backgroundColor: p.dark, alignItems: "center", paddingTop: 24, paddingBottom: 20, paddingHorizontal: 30 }}>
          {p.logo ? <View style={{ backgroundColor: "#ffffff", borderRadius: 14, padding: 8 }}><Image src={p.logo} style={{ width: 80, height: 80, objectFit: "contain" }} /></View> : null}
          <Text style={{ color: "#ffffff", fontFamily: "Helvetica-Bold", fontSize: 28, marginTop: 10, textAlign: "center" }}>{p.name.toUpperCase()}</Text>
          {p.motto ? <Text style={{ color: "#ffffff", fontFamily: "Helvetica-Oblique", fontSize: 14, marginTop: 4, opacity: 0.85 }}>&quot;{p.motto}&quot;</Text> : null}
        </View>
        <View style={{ alignItems: "center", paddingTop: 20, paddingHorizontal: 40 }}>
          <Text style={{ backgroundColor: p.accent, color: "#ffffff", fontFamily: "Helvetica-Bold", fontSize: 16, paddingVertical: 6, paddingHorizontal: 18, borderRadius: 14, letterSpacing: 1.5 }}>ADMISSIONS OPEN · {p.year}</Text>
          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 36, color: p.dark, marginTop: 16, textAlign: "center" }}>Senior One &amp; Senior Five</Text>
          <Text style={{ fontSize: 16, color: "#334155", marginTop: 6 }}>Day &amp; Boarding · Apply online in 10 minutes</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 26, paddingTop: 22, paddingHorizontal: 50 }}>
          <View style={{ alignItems: "center", backgroundColor: p.light, borderRadius: 16, padding: 14 }}>
            <Image src={p.qr} style={{ width: 180, height: 180 }} />
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 14, color: p.dark, marginTop: 6 }}>Scan to apply</Text>
          </View>
          <View style={{ flex: 1, fontSize: 15, gap: 8 }}>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 19, color: p.main, marginBottom: 4 }}>How to apply</Text>
            <Text>1. Scan the code with a phone, or open</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 16, color: p.dark }}>{p.shortUrl}</Text>
            <Text>2. Fill in the child&apos;s details</Text>
            <Text>3. Add a passport photo and the PLE (S1) or UCE (S5) results slip</Text>
            <Text>4. The school will call you for an interview</Text>
          </View>
        </View>
        <View style={{ alignItems: "center", paddingTop: 16, paddingHorizontal: 50, fontSize: 14, color: "#334155" }}>
          {p.closes ? <Text style={{ fontFamily: "Helvetica-Bold", color: "#b91c1c", fontSize: 16 }}>Closing date: {p.closes}</Text> : null}
          {p.note ? <Text style={{ marginTop: 6, textAlign: "center", fontSize: 12.5 }}>{p.note.slice(0, 220)}</Text> : null}
        </View>
        <View style={{ marginTop: 14, marginHorizontal: 50, borderWidth: 1.5, borderColor: p.accent, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16 }}>
          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 14, color: p.main, marginBottom: 6 }}>Have these ready</Text>
          {["A passport-size photo of the child (a clear phone photo is fine)", "The PLE results slip (for S1) or UCE results slip (for S5)", "The last school report (if you have it)", "A parent's or guardian's phone number"].map((t) => (
            <View key={t} style={{ flexDirection: "row", marginBottom: 3 }}><Text style={{ color: p.accent, fontFamily: "Helvetica-Bold", fontSize: 12, width: 14 }}>›</Text><Text style={{ fontSize: 12, flex: 1 }}>{t}</Text></View>
          ))}
          <Text style={{ fontSize: 11, color: "#475569", marginTop: 4 }}>No smartphone? Visit the school office and we will help you apply.</Text>
        </View>
        <View style={{ marginTop: "auto", backgroundColor: p.main, alignItems: "center", paddingVertical: 14, paddingHorizontal: 30 }}>
          <Text style={{ color: "#ffffff", fontSize: 15, fontFamily: "Helvetica-Bold" }}>Enquiries: {[p.phone, p.altPhone].filter(Boolean).join(" · ")}</Text>
          <Text style={{ color: "#ffffff", fontSize: 11, marginTop: 3, opacity: 0.9 }}>{[p.postal, p.email].filter(Boolean).join(" · ")}</Text>
        </View>
      </Page>
    </Document>
  );
}
