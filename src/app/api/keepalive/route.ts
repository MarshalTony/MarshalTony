import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Daily keep-alive (Vercel cron, vercel.json): one small database read so the free Supabase
 * project never counts as inactive and is not paused during the holidays.
 * Returns nothing sensitive. If CRON_SECRET is set on Vercel, only Vercel's cron may call it.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const started = Date.now();
  try {
    const [students] = await Promise.all([prisma.student.count({ where: { status: "ACTIVE" } }), prisma.schoolSetting.findUnique({ where: { id: 1 }, select: { id: true } })]);
    return Response.json({ ok: true, at: new Date().toISOString(), ms: Date.now() - started, students: students > 0 }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ ok: false, at: new Date().toISOString() }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
