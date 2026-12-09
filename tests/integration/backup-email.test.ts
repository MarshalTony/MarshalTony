import net from "node:net";
import zlib from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { emailNightlyBackup } from "@/server/backup";

/** A tiny SMTP server that keeps every message it receives. */
function smtpSink() {
  const messages: string[] = [];
  const server = net.createServer((s) => {
    let inData = false;
    let buf = "";
    s.write("220 sink\r\n");
    s.on("data", (d) => {
      if (inData) {
        buf += d.toString("latin1");
        if (buf.endsWith("\r\n.\r\n")) { messages.push(buf); inData = false; buf = ""; s.write("250 ok\r\n"); }
        return;
      }
      for (const l of d.toString().split("\r\n").filter(Boolean)) {
        const c = l.slice(0, 4).toUpperCase();
        if (c === "DATA") { inData = true; s.write("354 go\r\n"); } else if (c === "QUIT") s.end("221 bye\r\n"); else s.write("250 ok\r\n");
      }
    });
  });
  return { server, messages };
}

describe("nightly backup by email", () => {
  const sink = smtpSink();
  const env = { ...process.env };
  let port = 0;
  // the audit log cannot be cleared, so every run uses its own address
  const to = `office-${Date.now()}@example.com`;
  beforeAll(async () => {
    await new Promise<void>((r) => sink.server.listen(0, "127.0.0.1", () => r()));
    port = (sink.server.address() as net.AddressInfo).port;
  });
  afterAll(async () => {
    process.env = env;
    sink.server.close();
  });

  it("does nothing while email is not set up", async () => {
    delete process.env.SMTP_HOST;
    expect((await emailNightlyBackup()).status).toBe("SKIPPED");
  });

  it("a failed send is recorded but does not block the next try", async () => {
    Object.assign(process.env, { SMTP_HOST: "127.0.0.1", SMTP_PORT: "1", BACKUP_EMAIL_TO: to });
    expect((await emailNightlyBackup()).status).toBe("FAILED");
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: "BACKUP_EMAIL", details: { path: ["to"], equals: to } } });
    expect((log.details as any).status).toBe("FAILED");
  });

  it("sends the records once, and not again within 20 hours", async () => {
    process.env.SMTP_PORT = String(port);
    const r = await emailNightlyBackup();
    expect(r.status).toBe("SENT");
    expect(sink.messages).toHaveLength(1);
    const raw = sink.messages[0];
    expect(raw).toContain(`To: ${to}`);
    expect(raw).toMatch(/smis-records-.*\.json\.gz/);
    // the records attachment is gzipped JSON with every table except sign-in sessions
    const b64 = raw.split(/filename="?smis-records-[^\r\n]*\r\n(?:[^\r\n]+\r\n)*\r\n/)[1].split("\r\n--")[0].replace(/\r\n/g, "");
    const data = JSON.parse(zlib.gunzipSync(Buffer.from(b64, "base64")).toString()).data;
    expect(data.Student.length).toBe(await prisma.student.count());
    expect(data.Session).toBeUndefined();

    expect((await emailNightlyBackup()).status).toBe("SKIPPED");
    expect(sink.messages).toHaveLength(1);
    // the following night it sends again
    expect((await emailNightlyBackup(new Date(Date.now() + 21 * 3600_000))).status).toBe("SENT");
    expect(sink.messages).toHaveLength(2);
  });
});
