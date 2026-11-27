import Link from "next/link";
import { getCurrentCompany } from "@/lib/currentUser";
import { prisma } from "@/lib/prisma";
import { getOrCreateEInvoiceSetup, isoDate } from "@/lib/einvoicing/server";
import { TYPE_LABEL } from "@/lib/einvoicing/compute";
import { SubmissionClient } from "./SubmissionClient";
import { EisBadge } from "../EisBadge";

export const dynamic = "force-dynamic";

const fmtTime = (d: Date) => d.toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" });

// BIR e-invoice submission: issued documents the BIR hasn't acknowledged yet,
// submitted one by one or in bulk, plus the log of recent attempts.
export default async function SubmissionPage() {
  const company = await getCurrentCompany();
  if (!company) return <main className="mx-auto max-w-6xl px-4 py-8"><p className="text-neutral-600">Complete company setup first.</p></main>;
  const [setup, pending, log] = await Promise.all([
    getOrCreateEInvoiceSetup(company.id),
    prisma.eInvoice.findMany({
      where: { companyId: company.id, status: "ISSUED", eisStatus: { not: "ACKNOWLEDGED" } },
      orderBy: [{ date: "asc" }, { number: "asc" }],
      take: 500,
      select: { id: true, number: true, type: true, date: true, buyerName: true, totalAmount: true, eisStatus: true, eisError: true },
    }),
    prisma.eisSubmission.findMany({
      where: { companyId: company.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, attempt: true, mode: true, status: true, ackNo: true, message: true, createdAt: true, eInvoice: { select: { id: true, number: true } } },
    }),
  ]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
      <h1 className="text-xl font-medium text-neutral-900">BIR e-invoice submission</h1>
      <p className="mt-1 max-w-3xl text-sm text-neutral-500">
        Issued invoices and notes the BIR hasn&apos;t acknowledged yet. Select and submit them; failed ones show the reason so you can fix
        the data (customer TIN, company details) and resubmit.
      </p>
      <p className={`mt-3 rounded-lg border px-3 py-2 text-xs ${setup.eisMode === "TEST" ? "border-amber-200 bg-amber-50 text-amber-800" : "border-blue-200 bg-blue-50 text-blue-800"}`}>
        Connection: <b>{setup.eisMode}</b>.{" "}
        {setup.eisMode === "TEST" ? "Submissions go to the built-in EIS simulator; nothing is sent to the BIR." : "Submissions go to the BIR EIS."}{" "}
        <Link href="/einvoicing/settings" className="underline">Change</Link>
      </p>

      <SubmissionClient
        rows={pending.map((r) => ({
          id: r.id, number: r.number, type: TYPE_LABEL[r.type], date: isoDate(r.date), buyer: r.buyerName, total: Number(r.totalAmount), eisStatus: r.eisStatus, error: r.eisError,
        }))}
      />

      <h2 className="mt-8 text-sm font-medium text-neutral-800">Recent submission attempts</h2>
      <div className="mt-2 overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs text-neutral-600">
            <tr><th className="px-3 py-2 font-medium">When</th><th className="px-3 py-2 font-medium">Document</th><th className="px-3 py-2 font-medium">Mode</th><th className="px-3 py-2 font-medium">Result</th><th className="px-3 py-2 font-medium">Details</th></tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {log.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-neutral-400">No submissions yet.</td></tr>}
            {log.map((s) => (
              <tr key={s.id}>
                <td className="whitespace-nowrap px-3 py-2 text-xs text-neutral-600">{fmtTime(s.createdAt)}</td>
                <td className="px-3 py-2"><Link href={`/einvoicing/documents/${s.eInvoice.id}`} className="font-mono text-xs text-brand-blue hover:underline">{s.eInvoice.number}</Link><span className="ml-1 text-[11px] text-neutral-400">#{s.attempt}</span></td>
                <td className="px-3 py-2 text-xs">{s.mode}</td>
                <td className="px-3 py-2"><EisBadge status={s.status} /></td>
                <td className="px-3 py-2 text-xs text-neutral-600">{s.ackNo ? <span className="font-mono">{s.ackNo}</span> : s.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
