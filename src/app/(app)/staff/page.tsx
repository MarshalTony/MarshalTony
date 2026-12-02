import Link from "next/link";
import { Download, Upload, UserPlus, KeyRound, IdCard } from "lucide-react";
import { MenuButton } from "@/components/menu-button";
import { prisma } from "@/lib/db";
import { requirePage, can } from "@/server/auth";
import { Button } from "@/components/ui/button";
import { Alert, PageHeader, StatusBadge } from "@/components/ui/card";
import { FilterBar } from "@/components/filters";
import { Pagination, Table, THead, TH, TR, TD, pageParams, sp, type SP } from "@/components/data-table";
import { deleteStaff, renumberStaff } from "@/server/actions/staff";
import { ConfirmAction } from "@/components/forms";
import { isNewStyleStaffNo } from "@/lib/staff-no";
import { RowActions } from "@/components/row-actions";

export const metadata = { title: "Staff" };

export default async function StaffList({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requirePage("staff.view");
  const manage = can(user, "staff.manage");
  const params = await searchParams;
  const q = sp(params, "q");
  const { page, pageSize, skip, take } = pageParams(params);
  const where = {
    AND: [
      q ? { OR: [{ firstName: { contains: q, mode: "insensitive" as const } }, { lastName: { contains: q, mode: "insensitive" as const } }, { staffNo: { contains: q, mode: "insensitive" as const } }, { designation: { contains: q, mode: "insensitive" as const } }] } : {},
      sp(params, "departmentId") ? { departmentId: sp(params, "departmentId") } : {},
      { status: sp(params, "status") ?? "ACTIVE" },
    ],
  };
  const oldStyle = manage ? (await prisma.staff.findMany({ select: { staffNo: true } })).filter((x) => !isNewStyleStaffNo(x.staffNo)).length : 0;
  const [rows, total, depts] = await Promise.all([
    prisma.staff.findMany({ where, orderBy: { lastName: "asc" }, skip, take, include: { department: true, subjects: { include: { subject: true } } } }),
    prisma.staff.count({ where }),
    prisma.department.findMany({ orderBy: { name: "asc" } }),
  ]);
  return (
    <>
      <PageHeader title="Staff" description={`${total} staff`} actions={
        <>
          <Button asChild variant="outline"><a href={`/api/export/staff?status=${sp(params, "status") ?? "ACTIVE"}`}><Download />Export</a></Button>
          {can(user, "users.manage") && <Button asChild variant="outline"><Link href="/staff/logins"><KeyRound />Staff logins</Link></Button>}
          {can(user, "staff.manage") && (() => {
            const q = new URLSearchParams(Object.entries({ q: sp(params, "q"), departmentId: sp(params, "departmentId"), status: sp(params, "status") }).filter(([, v]) => v) as [string, string][]);
            return <MenuButton label="ID cards" icon={<IdCard />} items={[
              { href: `/api/pdf/staff-id-cards?${q.toString() ? `${q}&` : ""}layout=card`, label: "Card size (85.6 × 54 mm)", hint: "One card per page — front then back; for card printers", icon: <IdCard />, external: true },
              { href: `/api/pdf/staff-id-cards?${q.toString() ? `${q}&` : ""}layout=sheet`, label: "8 per A4 sheet", hint: "With cut marks; print double-sided, flip on long edge", icon: <IdCard />, external: true },
              { href: "/students/id-cards?tab=staff", label: "Who still needs a card", hint: "Never printed, lost or expired — print just those", icon: <IdCard /> },
            ]} />;
          })()}
          {can(user, "staff.manage") && <Button asChild variant="outline"><Link href="/imports?kind=staff"><Upload />Import</Link></Button>}
          {can(user, "staff.manage") && <Button asChild><Link href="/staff/new"><UserPlus />Register staff</Link></Button>}
        </>
      } />
      {oldStyle > 0 && (
        <Alert tone="info" className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span><b>{oldStyle}</b> staff still have old-style numbers. New numbers look like <span className="font-mono">BOHS/ST/2026/4821</span> (year joined + a random 4-digit number).</span>
            <ConfirmAction action={renumberStaff} fields={{}} label="Give them new numbers" variant="default"
              confirm={`Give ${oldStyle} staff a new staff number (BOHS/ST/year/random)? The old numbers are kept in the audit log. Staff ID cards already printed keep working when scanned, but show the old number — reprint them.`} />
          </div>
        </Alert>
      )}
      {sp(params, "deleted") === "1" && <Alert tone="success" className="mb-4">The record was deleted. The deletion is recorded in the audit log.</Alert>}
      <FilterBar searchPlaceholder="Name, staff no. or designation" filters={[
        { name: "departmentId", label: "Department", options: depts.map((d) => ({ value: d.id, label: d.name })) },
        { name: "status", label: "Status", allowAll: false, value: sp(params, "status") ?? "ACTIVE", options: ["ACTIVE", "ON_LEAVE", "SUSPENDED", "EXITED"].map((s) => ({ value: s, label: s.replace("_", " ") })) },
      ]} />
      <Table>
        <THead><tr><TH>Staff No.</TH><TH>Name</TH><TH>Designation</TH><TH>Department</TH><TH>Subjects</TH><TH>Phone</TH><TH>Status</TH><TH className="text-right">Actions</TH></tr></THead>
        <tbody>
          {rows.map((s) => (
            <TR key={s.id}>
              <TD className="font-mono text-xs">{s.staffNo}</TD>
              <TD><Link href={`/staff/${s.id}`} className="font-medium text-brand-800 hover:underline">{s.lastName} {s.firstName}</Link></TD>
              <TD>{s.designation}</TD>
              <TD>{s.department?.name ?? "—"}</TD>
              <TD className="text-xs">{s.subjects.map((x) => x.subject.code).join(", ")}</TD>
              <TD className="text-xs">{s.phone}</TD>
              <TD><StatusBadge status={s.status} /></TD>
              <TD>
                <RowActions
                  label={`${s.lastName} ${s.firstName}`}
                  viewHref={`/staff/${s.id}`}
                  editHref={manage ? `/staff/${s.id}/edit` : undefined}
                  deleteAction={manage ? deleteStaff : undefined}
                  deleteFields={{ id: s.id }}
                  deleteConfirm={`Permanently delete ${s.lastName} ${s.firstName} (${s.staffNo})? Only use this for a record entered by mistake. Staff with allocations, payroll, attendance or other history cannot be deleted — set their status to Exited instead.`}
                />
              </TD>
            </TR>
          ))}
          {rows.length === 0 && <TR><TD colSpan={8} className="py-8 text-center text-slate-500">No staff match these filters.</TD></TR>}
        </tbody>
      </Table>
      <Pagination base="/staff" params={params} total={total} page={page} pageSize={pageSize} />
    </>
  );
}
