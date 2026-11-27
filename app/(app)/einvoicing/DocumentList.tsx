import Link from "next/link";
import type { EInvoiceType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isoDate } from "@/lib/einvoicing/server";
import { TYPE_LABEL } from "@/lib/einvoicing/compute";
import { DocStatusBadge, EisBadge } from "./EisBadge";

const TABS: [string, string][] = [["ALL", "All"], ["DRAFT", "Drafts"], ["ISSUED", "Issued"], ["FAILED", "BIR failed"], ["CANCELLED", "Cancelled"]];
const fmt = (d: Date) => d.toLocaleDateString("en-PH", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
const money = (v: number) => v.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Shared list for Sales invoices and Credit / debit notes.
export async function DocumentList({ companyId, types, basePath, searchParams }: {
  companyId: string; types: EInvoiceType[]; basePath: string; searchParams: { tab?: string; q?: string };
}) {
  const tab = TABS.some(([k]) => k === searchParams.tab) ? searchParams.tab! : "ALL";
  const q = (searchParams.q ?? "").trim();
  const where: Prisma.EInvoiceWhereInput = {
    companyId,
    type: { in: types },
    ...(tab === "FAILED" ? { eisStatus: "FAILED", status: "ISSUED" } : tab === "ALL" ? {} : { status: tab as "DRAFT" | "ISSUED" | "CANCELLED" }),
    ...(q ? { OR: [{ number: { contains: q, mode: "insensitive" } }, { buyerName: { contains: q, mode: "insensitive" } }, { buyerTin: { contains: q } }] } : {}),
  };
  const rows = await prisma.eInvoice.findMany({
    where,
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 300,
    select: { id: true, number: true, type: true, date: true, buyerName: true, buyerTin: true, totalAmount: true, vatAmount: true, status: true, eisStatus: true, refInvoice: { select: { number: true } } },
  });
  const qs = (t: string) => `${basePath}?tab=${t}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-1 border-b border-neutral-200">
        {TABS.map(([k, label]) => (
          <Link key={k} href={qs(k)} className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === k ? "border-brand-navy font-medium text-brand-navy" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>{label}</Link>
        ))}
        <form className="mb-1 ml-auto">
          <input type="hidden" name="tab" value={tab} />
          <input name="q" defaultValue={q} placeholder="Search no., customer or TIN" className="w-60 rounded border border-neutral-300 px-2 py-1 text-xs" />
        </form>
      </div>
      <div className="mt-3 overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs text-neutral-600">
            <tr>
              <th className="px-3 py-2 font-medium">No.</th>
              {types.length > 1 && <th className="px-3 py-2 font-medium">Type</th>}
              <th className="px-3 py-2 font-medium">Date</th>
              <th className="px-3 py-2 font-medium">Customer</th>
              <th className="px-3 py-2 text-right font-medium">VAT</th>
              <th className="px-3 py-2 text-right font-medium">Total (₱)</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">BIR</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {rows.length === 0 && <tr><td colSpan={8} className="px-3 py-8 text-center text-neutral-400">Nothing here yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-neutral-50">
                <td className="px-3 py-2">
                  <Link href={`/einvoicing/documents/${r.id}`} className="font-mono text-xs text-brand-blue hover:underline">{r.status === "DRAFT" ? "Draft" : r.number}</Link>
                  {r.refInvoice && <div className="text-[11px] text-neutral-500">for {r.refInvoice.number}</div>}
                </td>
                {types.length > 1 && <td className="px-3 py-2 text-xs text-neutral-600">{TYPE_LABEL[r.type]}</td>}
                <td className="whitespace-nowrap px-3 py-2 text-neutral-700">{fmt(r.date)}</td>
                <td className="px-3 py-2"><div className="text-neutral-800">{r.buyerName}</div>{r.buyerTin && <div className="text-[11px] text-neutral-500">TIN {r.buyerTin}</div>}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-mono text-xs">{money(Number(r.vatAmount))}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-mono">{money(Number(r.totalAmount))}</td>
                <td className="px-3 py-2"><DocStatusBadge status={r.status} /></td>
                <td className="px-3 py-2">{r.status === "ISSUED" ? <EisBadge status={r.eisStatus} /> : <span className="text-xs text-neutral-300">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-neutral-400">Showing up to 300, newest first. {rows.length > 0 && `Dated ${isoDate(rows[rows.length - 1].date)} to ${isoDate(rows[0].date)}.`}</p>
    </div>
  );
}
