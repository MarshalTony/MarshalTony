import "server-only";
import React from "react";
import { Image, Text, View } from "./pdf-kit";
import { shortCode } from "@/lib/report-verify";

/** "Scan to verify" block printed on report cards: the QR code, a short code, and one line of explanation. */
export function QrBlock({ png, token, size = 62, stacked }: { png: Buffer; token: string; size?: number; stacked?: boolean }) {
  if (stacked) return (
    <View style={{ width: size + 24, alignItems: "center" }} wrap={false}>
      <Image src={png} style={{ width: size, height: size }} />
      <Text style={{ fontSize: 6.5, fontFamily: "Helvetica-Bold", marginTop: 2, textAlign: "center" }}>Scan to verify</Text>
      <Text style={{ fontSize: 6, color: "#333333" }}>Code: {shortCode(token)}</Text>
    </View>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 6 }} wrap={false}>
      <View style={{ alignItems: "flex-end", maxWidth: 170 }}>
        <Text style={{ fontSize: 7.5, fontFamily: "Helvetica-Bold" }}>Scan to verify this report</Text>
        <Text style={{ fontSize: 6.5, textAlign: "right", color: "#333333" }}>Use any phone camera. A genuine report opens the school&apos;s official copy — compare the marks.</Text>
        <Text style={{ fontSize: 6.5, marginTop: 1, color: "#333333" }}>Code: {shortCode(token)}</Text>
      </View>
      <Image src={png} style={{ width: size, height: size }} />
    </View>
  );
}
