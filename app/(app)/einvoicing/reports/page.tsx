import Link from "next/link";
import { getCurrentCompany } from "@/lib/currentUser";
import { prisma } from "@/lib/prisma";
import { isoDate } from "@/lib/einvoicing/server";
import { TYPE_LABEL } from "@/lib/einvoicing/compute";

export const dynamic = "force-dynamic";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const n = (v: unknown) => Number(v ?? 0);
const money = (v: number) => v.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const REPORTS = [["summary", "Sales summary by month"], ["customer", "Sales by customer"], ["register", "E-invoice register"]] as const;

// Reports & analytics for issued e-invoices. Credit notes subtract, debit notes add.
export default async function ReportsPage({ searchParams }: { searchParams: { r?: string; from?: string; to?: string } }) {
  const company = await getCurrentCompany();
  if (!company) return <main className="mx-auto max-w-6xl px-4 py-8"><p className="text-neutral-600">Complete company setup first.</p></main>;
  const today = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  const to = ISO.test(searchParams.to ?? "") ? searchParams.to! : today;
  const from = ISO.test(searchParams.from ?? "") ? searchParams.from! : `${to.slice(0, 4)}-01-01`;
  const report = REPORTS.some(([k]) => k === searchParams.r) ? searchParams.r! : "summary";

  const docs = await prisma.eInvoice.findMany({
    where: { companyId: company.id, status: "ISSUED", date: { gte: d(from), lte: d(to) } },
    orderBy: [{ date: "asc" }, { number: "asc" }],
    select: { id: true, number: true, type: true, date: true, buyerName: true, buyerTin: true, vatableSales: true, zeroRatedSales: true, vatExemptSales: true, vatAmount: true, totalAmount: true, eisStatus: true, eisAckNo: true },
  });
  const sign = (t: string) => (t === "CREDIT_NOTE" ? -1 : 1);
  type Agg = { key: string; label: string; count: number; vatable: number; zero: number; exempt: number; vat: number; total: number };
  const add = (m: Map<string, Agg>, key: string, label: string, x: (typeof docs)[number]) => {
    const a = m.get(key) ?? { key, label, count: 0, vatable: 0, zero: 0, exempt: 0, vat: 0, total: 0 };
    const s = sign(x.type);
    a.count++; a.vatable += s * n(x.vatableSales); a.zero += s * n(x.zeroRatedSales); a.exempt += s * n(x.vatExemptSales); a.vat += s * n(x.vatAmount); a.total += s * n(x.totalAmount);
    m.set(key, a);
  };
  const groups = new Map<string, Agg>();
  for (const x of docs) {
    if (report === "summary") { const k = isoDate(x.date).slice(0, 7); add(groups, k, d(`${k}-01`).toLocaleDateString("en-PH", { timeZone: "UTC", month: "long", year: "numeric" }), x); }
    else if (report === "customer") add(groups, `${x.buyerName}|${x.buyerTin ?? ""}`, x.buyerName, x);
  }
  const aggRows = [...groups.values()].sort((a, b) => (report === "customer" ? b.total - a.total : a.key.localeCompare(b.key)));
  const grand = aggRows.reduce((g, a) => ({ count: g.count + a.count, vatable: g.vatable + a.vatable, zero: g.zero + a.zero, exempt: g.exempt + a.exempt, vat: g.vat + a.vat, total: g.total + a.total }), { count: 0, vatable: 0, zero: 0, exempt: 0, vat: 0, total: 0 });
  const qs = (r: string) => `/einvoicing/reports?r=${r}&from=${from}&to=${to}`;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 print:p-0">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-medium text-neutral-900">Reports &amp; analytics</h1>
          <p className="mt-1 text-sm text-neutral-500">Issued e-invoices only (drafts and cancelled ones are left out). Credit notes are subtracted.</p>
        </div>
        <form className="flex flex-wrap items-center gap-2 text-sm">
          <input type="hidden" name="r" value={report} />
          <input type="date" name="from" defaultValue={from} className="rounded border border-neutral-300 px-2 py-1 text-xs" />
          <span className="text-neutral-400">to</span>
          <input type="date" name="to" defaultValue={to} className="rounded border border-neutral-300 px-2 py-1 text-xs" />
          <button className="rounded bg-brand-navy px-3 py-1 text-xs text-white">Run</button>
          <a href={`/api/einvoicing/reports/export?from=${from}&to=${to}`} className="rounded border border-neutral-300 px-3 py-1 text-xs text-neutral-700 hover:bg-neutral-50">Export CSV</a>
        </form>
      </div>
      <div className="mt-4 flex flex-wrap gap-1 border-b border-neutral-200 print:hidden">
        {REPORTS.map(([k, t]) => (
          <Link key={k} href={qs(k)} className={`-mb-px border-b-2 px-3 py-2 text-sm ${report === k ? "border-brand-navy font-medium text-brand-navy" : "border-transparent text-neutral-500 hover:text-neutral-800"}`}>{t}</Link>
        ))}
      </div>
      <h2 className="mt-4 text-sm font-medium text-neutral-800">{company.registeredName || company.tradeName} · {REPORTS.find(([k]) => k === report)![1]} · {from} to {to}</h2>

      <div className="mt-2 overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        {report === "register" ? (
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left text-xs text-neutral-600">
              <tr><th className="px-3 py-2 font-medium">Date</th><th className="px-3 py-2 font-medium">No.</th><th className="px-3 py-2 font-medium">Type</th><th className="px-3 py-2 font-medium">Customer / TIN</th><th className="px-3 py-2 text-right font-medium">VATable</th><th className="px-3 py-2 text-right font-medium">Zero-rated</th><th className="px-3 py-2 text-right font-medium">Exempt</th><th className="px-3 py-2 text-right font-medium">VAT</th><th className="px-3 py-2 text-right font-medium">Total</th><th className="px-3 py-2 font-medium">BIR ack. no.</th></tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {docs.length === 0 && <tr><td colSpan={10} className="px-3 py-8 text-center text-neutral-400">No issued e-invoices in this period.</td></tr>}
              {docs.map((x) => {
                const s = sign(x.type);
                return (
                  <tr key={x.id}>
                    <td className="whitespace-nowrap px-3 py-1.5">{isoDate(x.date)}</td>
                    <td className="px-3 py-1.5"><Link href={`/einvoicing/documents/${x.id}`} className="font-mono text-xs text-brand-blue hover:underline">{x.number}</Link></td>
                    <td className="px-3 py-1.5 text-xs">{TYPE_LABEL[x.type]}</td>
                    <td className="px-3 py-1.5">{x.buyerName}<div className="text-[11px] text-neutral-500">{x.buyerTin}</div></td>
                    {[x.vatableSales, x.zeroRatedSales, x.vatExemptSales, x.vatAmount, x.totalAmount].map((v, i) => <td key={i} className="whitespace-nowrap px-3 py-1.5 text-right font-mono">{money(s * n(v))}</td>)}
                    <td className="px-3 py-1.5 font-mono text-[11px]">{x.eisAckNo ?? <span className="text-amber-600">{x.eisStatus.toLowerCase().replace("_", " ")}</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-left text-xs text-neutral-600">
              <tr><th className="px-3 py-2 font-medium">{report === "summary" ? "Month" : "Customer"}</th><th className="px-3 py-2 text-right font-medium">Documents</th><th className="px-3 py-2 text-right font-medium">VATable sales</th><th className="px-3 py-2 text-right font-medium">Zero-rated</th><th className="px-3 py-2 text-right font-medium">VAT-exempt</th><th className="px-3 py-2 text-right font-medium">VAT</th><th className="px-3 py-2 text-right font-medium">Total (₱)</th></tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {aggRows.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-neutral-400">No issued e-invoices in this period.</td></tr>}
              {aggRows.map((a) => (
                <tr key={a.key}>
                  <td className="px-3 py-1.5 text-neutral-800">{a.label}</td>
                  <td className="px-3 py-1.5 text-right">{a.count}</td>
                  {[a.vatable, a.zero, a.exempt, a.vat, a.total].map((v, i) => <td key={i} className="whitespace-nowrap px-3 py-1.5 text-right font-mono">{money(v)}</td>)}
                </tr>
              ))}
            </tbody>
            {aggRows.length > 0 && (
              <tfoot className="border-t-2 border-neutral-300 font-semibold">
                <tr><td className="px-3 py-2">Total</td><td className="px-3 py-2 text-right">{grand.count}</td>{[grand.vatable, grand.zero, grand.exempt, grand.vat, grand.total].map((v, i) => <td key={i} className="whitespace-nowrap px-3 py-2 text-right font-mono">{money(v)}</td>)}</tr>
              </tfoot>
            )}
          </table>
        )}
      </div>
    </main>
  );
}
