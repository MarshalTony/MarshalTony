import { prisma } from "@/lib/db";
import { getCurrentUser, can } from "@/server/auth";
import { studentWhere } from "@/server/queries/students";

/** How many students (and boys / girls) match the Students filters — used by the Print list window as choices change. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || !can(user, "students.view")) return new Response("Forbidden", { status: 403 });
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const rows = await prisma.student.groupBy({ by: ["gender"], where: studentWhere(params), _count: true });
  const boys = rows.find((r) => r.gender === "MALE")?._count ?? 0;
  const girls = rows.find((r) => r.gender === "FEMALE")?._count ?? 0;
  const total = rows.reduce((a, r) => a + r._count, 0);
  return Response.json({ total, boys, girls }, { headers: { "Cache-Control": "no-store" } });
}
