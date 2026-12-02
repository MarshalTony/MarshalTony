import type { PermissionCode } from "./permissions";

/** Big "Quick tasks" buttons at the top of the dashboard: the jobs each person does most. */
export type Audience = "teacher" | "classTeacher" | "academic" | "office" | "finance" | "head";
export type QuickTask = { key: string; label: string; hint: string; href: string; icon: string; perms: PermissionCode[]; for: Audience[] };

export const QUICK_TASKS: QuickTask[] = [
  { key: "register", label: "Take register", hint: "Mark today's present & absent", href: "/attendance", icon: "check", perms: ["attendance.take"], for: ["classTeacher"] },
  { key: "marks", label: "Enter marks", hint: "Exam scores & activity scores", href: "/scores", icon: "pencil", perms: ["marks.enter", "marks.enter.any"], for: ["teacher", "classTeacher", "academic"] },
  { key: "comments", label: "Write report comments", hint: "Class-teacher comments for the latest exam", href: "/exams", icon: "message", perms: ["reports.comment.class"], for: ["classTeacher"] },
  { key: "headComments", label: "Headteacher's comments", hint: "Comments for the latest exam", href: "/exams", icon: "message", perms: ["reports.comment.head"], for: ["head"] },
  { key: "readiness", label: "What is still missing?", hint: "Marks, scores & comments not yet in", href: "/exams", icon: "list", perms: ["exams.manage", "marks.approve"], for: ["academic", "head"] },
  { key: "reportCards", label: "Print report cards", hint: "Year → term → exam → class", href: "/report-cards", icon: "file", perms: ["reportcards.generate"], for: ["academic", "head", "office"] },
  { key: "today", label: "Today's attendance", hint: "Registers taken & who is absent", href: "/attendance?tab=today", icon: "calendar", perms: ["attendance.view"], for: ["head", "academic", "office"] },
  { key: "findStudent", label: "Find a student", hint: "Search, filter, print class lists", href: "/students", icon: "search", perms: ["students.view"], for: ["office", "head", "academic", "classTeacher"] },
  { key: "register-student", label: "Register a student", hint: "New admission (number given automatically)", href: "/students/new", icon: "userPlus", perms: ["students.manage"], for: ["office"] },
  { key: "applications", label: "Online applications", hint: "New S1 / S5 applicants to call", href: "/students/applications", icon: "inbox", perms: ["students.manage"], for: ["office"] },
  { key: "idCards", label: "Student ID cards", hint: "Students → filter → Print list → ID cards", href: "/students", icon: "idcard", perms: ["students.manage"], for: ["office"] },
  { key: "payment", label: "Receive fees", hint: "Find the student → record payment → receipt", href: "/fees", icon: "wallet", perms: ["fees.collect"], for: ["finance"] },
  { key: "balances", label: "Fees balances", hint: "Who still owes this term", href: "/fees", icon: "chart", perms: ["fees.view"], for: ["finance", "head"] },
  { key: "staff", label: "Staff", hint: "Staff list, logins, staff ID cards", href: "/staff", icon: "users", perms: ["staff.manage"], for: ["office", "head"] },
  { key: "sms", label: "Send a message", hint: "SMS / email to parents or staff", href: "/messages", icon: "megaphone", perms: ["communication.send"], for: ["office", "head"] },
];

/** Which kinds of user this is, from permissions (roles can be edited, so permissions decide). */
export function audiencesOf(perms: Set<string>, opts: { classTeacher: boolean; hasStaff: boolean }): Audience[] {
  const a: Audience[] = [];
  if (opts.classTeacher && perms.has("attendance.take")) a.push("classTeacher");
  if (opts.hasStaff && perms.has("marks.enter")) a.push("teacher");
  if (perms.has("exams.manage") || perms.has("marks.approve")) a.push("academic");
  if (perms.has("reports.comment.head")) a.push("head");
  if (perms.has("students.manage")) a.push("office");
  if (perms.has("fees.collect") || perms.has("fees.manage")) a.push("finance");
  return a;
}

/** The quick tasks for this person: allowed by their permissions, meant for one of their audiences, in priority order. */
export function quickTasksFor(perms: Set<string>, audiences: Audience[], max = 8): QuickTask[] {
  return QUICK_TASKS.filter((t) => t.perms.some((p) => perms.has(p)) && t.for.some((x) => audiences.includes(x))).slice(0, max);
}
