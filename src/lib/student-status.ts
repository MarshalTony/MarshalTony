/** Student statuses as the school calls them (Students page buttons, badges, lists). */
export const STUDENT_STATUS_TABS: { value: string; label: string }[] = [
  { value: "ACTIVE", label: "Active" },
  { value: "SUSPENDED", label: "Suspended" },
  { value: "WITHDRAWN", label: "Left school" },
  { value: "TRANSFERRED", label: "Transferred" },
  { value: "GRADUATED", label: "Completed" },
  { value: "EXPELLED", label: "Expelled" },
  { value: "DELETED", label: "Deleted" },
];
export const statusLabel = (s: string) => STUDENT_STATUS_TABS.find((t) => t.value === s)?.label ?? s.charAt(0) + s.slice(1).toLowerCase();
