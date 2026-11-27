// BIR EIS status chip, used on lists, the document page and the dashboard.
const STYLE: Record<string, [string, string]> = {
  NOT_SUBMITTED: ["Not submitted", "bg-amber-100 text-amber-800"],
  PROCESSING: ["Submitted", "bg-blue-100 text-blue-800"],
  ACKNOWLEDGED: ["✓ Acknowledged", "bg-green-100 text-green-800"],
  FAILED: ["Failed", "bg-red-100 text-red-700"],
};

export function EisBadge({ status }: { status: string }) {
  const [label, cls] = STYLE[status] ?? [status, "bg-neutral-100 text-neutral-600"];
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${cls}`}>{label}</span>;
}

export function DocStatusBadge({ status }: { status: string }) {
  const cls = status === "ISSUED" ? "bg-green-50 text-green-700" : status === "DRAFT" ? "bg-neutral-100 text-neutral-600" : "bg-neutral-200 text-neutral-500 line-through";
  return <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${cls}`}>{status === "ISSUED" ? "Issued" : status === "DRAFT" ? "Draft" : "Cancelled"}</span>;
}
