import { describe, expect, it } from "vitest";
import { SHARE_DAYS, SHARE_TEMPLATES, cardFileName, emailState, shareExpired, shareExpiry, shareMessage, shareUrl } from "@/lib/report-share";

describe("report card links for parents", () => {
  it("expire after the set number of days", () => {
    const from = new Date("2026-12-06T08:00:00Z");
    const exp = shareExpiry(from);
    expect((exp.getTime() - from.getTime()) / 86400000).toBe(SHARE_DAYS);
    expect(shareExpired(exp, new Date(exp.getTime() - 1))).toBe(false);
    expect(shareExpired(exp, new Date(exp.getTime() + 1))).toBe(true);
  });

  it("builds the link and a safe file name", () => {
    expect(shareUrl("https://smis.bishopogez.com/", "abc")).toBe("https://smis.bishopogez.com/card/abc");
    expect(cardFileName("Okello Peter", "End of Term 3, Term 3 2026")).toBe("Okello Peter - End of Term 3, Term 3 2026.pdf");
    expect(cardFileName("Ny/ak\"ato <x>", "EOT")).toBe("Ny ak ato x - EOT.pdf");
    expect(cardFileName("", "")).toBe("-.pdf");
  });

  it("fills the messages with the link", () => {
    const m = shareMessage(SHARE_TEMPLATES.whatsapp, { parent: "Mr Okello", student: "Okello Peter", first: "Peter", class: "S1 A", exam: "EOT", school: "Bishop Ogez", link: "https://x/card/t" });
    expect(m).toContain("Dear Mr Okello");
    expect(m).toContain("Peter's report card for EOT (S1 A)");
    expect(m).toContain("https://x/card/t");
    expect(shareMessage(SHARE_TEMPLATES.emailSubject, { parent: "", student: "", first: "Peter", class: "", exam: "EOT", school: "", link: "" })).toBe("Peter's report card — EOT");
  });

  it("shows the email state", () => {
    const base = { email: "a@b.com", emailStatus: null, emailedAt: null, emailTo: null };
    expect(emailState({ ...base, email: null })).toBe("NO_EMAIL");
    expect(emailState(base)).toBe("NOT_SENT");
    expect(emailState({ ...base, emailStatus: "SENT", emailTo: "A@B.com", emailedAt: new Date() })).toBe("SENT");
    expect(emailState({ ...base, emailStatus: "FAILED", emailTo: "a@b.com", emailedAt: new Date() })).toBe("FAILED");
    expect(emailState({ ...base, emailStatus: "NOT_CONFIGURED", emailTo: "a@b.com", emailedAt: new Date() })).toBe("FAILED");
    expect(emailState({ ...base, emailStatus: "SENT", emailTo: "old@b.com", emailedAt: new Date() })).toBe("CHANGED");
  });
});
