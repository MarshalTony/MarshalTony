import { emailNightlyBackup } from "@/server/backup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Nightly backup by email (Vercel cron, vercel.json). Sends at most one copy per 20 hours to the school's
 * own mailbox, so an outside call can do no more than the cron itself. If CRON_SECRET is set on Vercel,
 * only Vercel's cron may call it. Returns the outcome only — never any data.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  try {
    const r = await emailNightlyBackup();
    return Response.json({ ok: r.status !== "FAILED", status: r.status, reason: r.reason ?? null }, { status: r.status === "FAILED" ? 500 : 200, headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ ok: false, status: "FAILED" }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
