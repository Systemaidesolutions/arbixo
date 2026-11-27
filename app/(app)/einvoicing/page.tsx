import Link from "next/link";
import { FileText, FileCheck2, Send, BadgeCheck, AlertTriangle, Plus, FileMinus, FilePlus, UserPlus, Package, CloudUpload, BarChart3, Settings, CheckCircle2 } from "lucide-react";
import { getCurrentCompany, getCurrentUserRecord } from "@/lib/currentUser";
import { prisma } from "@/lib/prisma";
import { getOrCreateEInvoiceSetup, isoDate } from "@/lib/einvoicing/server";
import { formatPeso } from "@/lib/format";
import { EisBadge } from "./EisBadge";

export const dynamic = "force-dynamic";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const phToday = () => new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const n = (v: unknown) => Number(v ?? 0);
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmtRange = (iso: string) => d(iso).toLocaleDateString("en-PH", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });

// Net sales: invoices and debit notes add, credit notes subtract.
const signed = (type: string, amt: number) => (type === "CREDIT_NOTE" ? -amt : amt);

export default async function EInvoicingDashboard({ searchParams }: { searchParams: { from?: string; to?: string } }) {
  const [company, me] = await Promise.all([getCurrentCompany(), getCurrentUserRecord()]);
  if (!company) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
        <h1 className="text-xl font-medium text-neutral-900">E-Invoicing</h1>
        <p className="mt-2 text-neutral-600">Complete company setup first.</p>
      </main>
    );
  }
  const today = phToday();
  const to = ISO.test(searchParams.to ?? "") ? searchParams.to! : today;
  const from = ISO.test(searchParams.from ?? "") ? searchParams.from! : `${to.slice(0, 8)}01`;
  const days = Math.max(1, Math.round((d(to).getTime() - d(from).getTime()) / 86400000) + 1);
  const prevTo = isoDate(new Date(d(from).getTime() - 86400000));
  const prevFrom = isoDate(new Date(d(from).getTime() - days * 86400000));
  // Trend: the 6 months ending with the range's last month.
  const end = d(to);
  const trendStart = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 5, 1));

  const base = { companyId: company.id, status: "ISSUED" as const };
  const [setup, inRange, prev, trendDocs, recent] = await Promise.all([
    getOrCreateEInvoiceSetup(company.id),
    prisma.eInvoice.findMany({ where: { ...base, date: { gte: d(from), lte: d(to) } }, select: { type: true, totalAmount: true, eisStatus: true } }),
    prisma.eInvoice.findMany({ where: { ...base, date: { gte: d(prevFrom), lte: d(prevTo) } }, select: { type: true, totalAmount: true } }),
    prisma.eInvoice.findMany({ where: { ...base, date: { gte: trendStart, lte: end } }, select: { type: true, totalAmount: true, date: true } }),
    prisma.eInvoice.findMany({ where: { companyId: company.id, status: { not: "DRAFT" } }, orderBy: [{ issuedAt: "desc" }], take: 6, select: { id: true, number: true, type: true, buyerName: true, totalAmount: true, eisStatus: true, status: true, date: true } }),
  ]);

  const sales = inRange.reduce((s, x) => s + signed(x.type, n(x.totalAmount)), 0);
  const prevSales = prev.reduce((s, x) => s + signed(x.type, n(x.totalAmount)), 0);
  const issued = inRange.length;
  const count = (st: string) => inRange.filter((x) => x.eisStatus === st).length;
  const ack = count("ACKNOWLEDGED");
  const processing = count("PROCESSING");
  const failed = count("FAILED");
  const notSent = count("NOT_SUBMITTED");
  const submitted = issued - notSent;
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
  const change = (a: number, b: number) => (b ? Math.round(((a - b) / Math.abs(b)) * 1000) / 10 : null);
  const salesChange = change(sales, prevSales);
  const countChange = change(issued, prev.length);
  // Everything not yet acknowledged needs someone to act, in the whole company (not just this range).
  const forAction = await prisma.eInvoice.count({ where: { ...base, eisStatus: { in: ["FAILED", "NOT_SUBMITTED"] } } });

  const months = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(trendStart.getUTCFullYear(), trendStart.getUTCMonth() + i, 1)));
  const trend = months.map((m) => {
    const docs = trendDocs.filter((x) => x.date.getUTCFullYear() === m.getUTCFullYear() && x.date.getUTCMonth() === m.getUTCMonth());
    return { label: MONTH[m.getUTCMonth()], sales: docs.reduce((s, x) => s + signed(x.type, n(x.totalAmount)), 0), count: docs.length };
  });

  const firstName = (me?.name ?? "").split(" ")[0];

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-brand-navy">Welcome back{firstName ? `, ${firstName}` : ""}!</h1>
          <p className="text-sm text-neutral-500">Here&apos;s your e-invoicing overview.</p>
        </div>
        <form className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm shadow-sm">
          <input type="date" name="from" defaultValue={from} className="rounded border border-neutral-200 px-1.5 py-1 text-xs" />
          <span className="text-neutral-400">–</span>
          <input type="date" name="to" defaultValue={to} className="rounded border border-neutral-200 px-1.5 py-1 text-xs" />
          <button className="rounded bg-brand-navy px-2.5 py-1 text-xs text-white">Apply</button>
        </form>
      </div>

      {setup.eisMode === "TEST" && (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <b>TEST mode:</b> submissions go to the built-in EIS simulator and nothing is sent to the BIR. Switch to LIVE in{" "}
          <Link href="/einvoicing/settings" className="underline">E-invoicing settings</Link> once the company&apos;s BIR EIS credentials are ready.
        </p>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi tone="blue" icon={<FileText size={20} />} title="Total sales (₱)" value={formatPeso(sales)} sub={salesChange === null ? `${fmtRange(from)} – ${fmtRange(to)}` : `${salesChange >= 0 ? "▲" : "▼"} ${Math.abs(salesChange)}% vs. prior period`} subTone={salesChange !== null && salesChange < 0 ? "red" : "green"} />
        <Kpi tone="green" icon={<FileCheck2 size={20} />} title="E-invoices issued" value={issued.toLocaleString()} sub={countChange === null ? "in this period" : `${countChange >= 0 ? "▲" : "▼"} ${Math.abs(countChange)}%`} subTone={countChange !== null && countChange < 0 ? "red" : "green"} />
        <Kpi tone="sky" icon={<Send size={20} />} title="Submitted to BIR" value={submitted.toLocaleString()} sub={`${pct(submitted, issued)}%`} subTone="green" />
        <Kpi tone="violet" icon={<BadgeCheck size={20} />} title="BIR acknowledged" value={ack.toLocaleString()} sub={`${pct(ack, issued)}%`} />
        <Kpi tone="rose" icon={<AlertTriangle size={20} />} title="For action" value={forAction.toLocaleString()} sub={<Link href="/einvoicing/submission" className="text-brand-blue hover:underline">View ›</Link>} />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-brand-navy">Sales &amp; e-invoicing trend</h2>
            <div className="flex gap-3 text-[11px] text-neutral-500">
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#1d5fb4]" /> Sales (₱)</span>
              <span className="flex items-center gap-1"><span className="h-0.5 w-4 bg-[#22a35a]" /> No. of e-invoices</span>
            </div>
          </div>
          <TrendChart data={trend} />
        </section>

        <section className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-brand-navy">BIR e-invoice status <span className="text-xs font-normal text-neutral-500">(this period)</span></h2>
          <div className="mt-3 flex flex-wrap items-center gap-6">
            <Donut total={issued} parts={[{ v: ack, c: "#22a35a" }, { v: processing, c: "#2563eb" }, { v: notSent, c: "#f59e0b" }, { v: failed, c: "#dc2626" }]} />
            <ul className="min-w-[14rem] flex-1 space-y-2 text-sm">
              {[
                ["Acknowledged by BIR", ack, "bg-[#22a35a]"],
                ["Submitted (for acknowledgement)", processing, "bg-[#2563eb]"],
                ["Not yet submitted", notSent, "bg-[#f59e0b]"],
                ["Failed / for resubmission", failed, "bg-[#dc2626]"],
              ].map(([label, v, c]) => (
                <li key={label as string} className="flex items-center justify-between gap-3 border-b border-neutral-100 pb-1.5">
                  <span className="flex items-center gap-2 text-neutral-700"><span className={`h-2.5 w-2.5 rounded-sm ${c}`} />{label}</span>
                  <span className="font-mono text-xs"><b>{(v as number).toLocaleString()}</b> ({pct(v as number, issued)}%)</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-brand-navy">Recent e-invoices</h2>
            <Link href="/einvoicing/invoices" className="text-sm text-brand-blue hover:underline">View all ›</Link>
          </div>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 text-left text-xs text-neutral-600">
                <tr><th className="px-2 py-2 font-medium">No.</th><th className="px-2 py-2 font-medium">Customer</th><th className="px-2 py-2 text-right font-medium">Amount (₱)</th><th className="px-2 py-2 font-medium">BIR status</th><th className="px-2 py-2 font-medium">Date</th></tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {recent.length === 0 && <tr><td colSpan={5} className="px-2 py-6 text-center text-neutral-400">No e-invoices yet. <Link href="/einvoicing/documents/new" className="text-brand-blue hover:underline">Create one</Link>.</td></tr>}
                {recent.map((r) => (
                  <tr key={r.id}>
                    <td className="px-2 py-2"><Link href={`/einvoicing/documents/${r.id}`} className="font-mono text-xs text-brand-blue hover:underline">{r.number}</Link></td>
                    <td className="px-2 py-2 text-neutral-700">{r.buyerName}</td>
                    <td className="px-2 py-2 text-right font-mono">{(r.type === "CREDIT_NOTE" ? -n(r.totalAmount) : n(r.totalAmount)).toLocaleString("en-PH", { minimumFractionDigits: 2 })}</td>
                    <td className="px-2 py-2">{r.status === "CANCELLED" ? <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-[11px] text-neutral-600">Cancelled</span> : <EisBadge status={r.eisStatus} />}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-neutral-600">{fmtRange(isoDate(r.date))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
          <h2 className="text-base font-semibold text-brand-navy">Quick actions</h2>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["/einvoicing/documents/new", "Create e-invoice", <Plus key="a" size={20} />],
              ["/einvoicing/documents/new?type=CREDIT_NOTE", "Create credit note", <FileMinus key="b" size={20} />],
              ["/einvoicing/documents/new?type=DEBIT_NOTE", "Create debit note", <FilePlus key="c" size={20} />],
              ["/einvoicing/customers", "Add customer", <UserPlus key="d" size={20} />],
              ["/einvoicing/products", "Products & services", <Package key="e" size={20} />],
              ["/einvoicing/submission", "Submit to BIR", <CloudUpload key="f" size={20} />],
              ["/einvoicing/reports", "E-invoice reports", <BarChart3 key="g" size={20} />],
              ["/einvoicing/settings", "Settings", <Settings key="h" size={20} />],
            ].map(([href, label, icon]) => (
              <Link key={href as string} href={href as string} className="flex flex-col items-center gap-1.5 rounded-lg border border-neutral-200 p-3 text-center text-xs font-medium text-neutral-700 hover:border-brand-blue hover:bg-blue-50/40">
                <span className="text-brand-blue">{icon}</span>{label}
              </Link>
            ))}
          </div>
          <div className="mt-4 rounded-lg bg-gradient-to-br from-brand-navy to-[#1d5fb4] p-3 text-white">
            <div className="text-sm font-semibold">BIR e-invoicing workflow</div>
            <ul className="mt-2 space-y-1 text-xs text-blue-50">
              {["Generate e-invoice", `Submit to BIR (${setup.eisMode === "TEST" ? "TEST simulator" : "EIS API"})`, "Receive acknowledgement", "Store & retrieve"].map((t) => (
                <li key={t} className="flex items-center gap-1.5"><CheckCircle2 size={14} className="text-green-300" />{t}</li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}

const TONES = {
  blue: ["bg-blue-50/70 border-blue-100", "bg-[#1d5fb4]"],
  green: ["bg-green-50/70 border-green-100", "bg-[#22a35a]"],
  sky: ["bg-sky-50/70 border-sky-100", "bg-[#2563eb]"],
  violet: ["bg-violet-50/70 border-violet-100", "bg-[#7c3aed]"],
  rose: ["bg-rose-50/70 border-rose-100", "bg-[#dc2626]"],
} as const;

function Kpi({ tone, icon, title, value, sub, subTone }: { tone: keyof typeof TONES; icon: React.ReactNode; title: string; value: string; sub: React.ReactNode; subTone?: "green" | "red" }) {
  const [card, chip] = TONES[tone];
  return (
    <div className={`rounded-xl border p-3 shadow-sm ${card}`}>
      <div className="flex items-center gap-2">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white ${chip}`}>{icon}</span>
        <span className="text-sm font-medium text-neutral-700">{title}</span>
      </div>
      <div className="mt-2 truncate text-xl font-bold text-brand-navy sm:text-2xl">{value}</div>
      <div className={`mt-0.5 text-xs font-medium ${subTone === "red" ? "text-red-600" : subTone === "green" ? "text-green-700" : "text-neutral-600"}`}>{sub}</div>
    </div>
  );
}

function TrendChart({ data }: { data: { label: string; sales: number; count: number }[] }) {
  const W = 560, H = 220, L = 64, R = 40, T = 12, B = 28;
  const maxS = Math.max(1, ...data.map((x) => x.sales));
  const maxC = Math.max(1, ...data.map((x) => x.count));
  const step = (W - L - R) / data.length;
  const y = (v: number, max: number) => T + (H - T - B) * (1 - Math.max(0, v) / max);
  const pts = data.map((x, i) => `${L + step * i + step / 2},${y(x.count, maxC)}`).join(" ");
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 h-auto w-full" role="img" aria-label="Monthly sales and number of e-invoices">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(maxS * t, maxS)} y2={y(maxS * t, maxS)} stroke="#eef0f3" />
          <text x={L - 6} y={y(maxS * t, maxS) + 3} textAnchor="end" fontSize="9" fill="#6b7280">{Math.round(maxS * t).toLocaleString()}</text>
          <text x={W - R + 6} y={y(maxC * t, maxC) + 3} fontSize="9" fill="#22a35a">{Math.round(maxC * t)}</text>
        </g>
      ))}
      {data.map((x, i) => (
        <g key={x.label + i}>
          <rect x={L + step * i + step * 0.22} y={y(x.sales, maxS)} width={step * 0.56} height={Math.max(0, H - B - y(x.sales, maxS))} fill="#1d5fb4" rx="2">
            <title>{`${x.label}: ₱${x.sales.toLocaleString("en-PH", { minimumFractionDigits: 2 })} · ${x.count} e-invoice(s)`}</title>
          </rect>
          <text x={L + step * i + step / 2} y={H - 10} textAnchor="middle" fontSize="10" fill="#374151">{x.label}</text>
        </g>
      ))}
      <polyline points={pts} fill="none" stroke="#22a35a" strokeWidth="2" />
      {data.map((x, i) => <circle key={i} cx={L + step * i + step / 2} cy={y(x.count, maxC)} r="3.5" fill="#fff" stroke="#22a35a" strokeWidth="2" />)}
    </svg>
  );
}

function Donut({ total, parts }: { total: number; parts: { v: number; c: string }[] }) {
  const R = 54, C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <svg viewBox="0 0 140 140" className="h-36 w-36 shrink-0" role="img" aria-label="E-invoice status breakdown">
      <circle cx="70" cy="70" r={R} fill="none" stroke="#e5e7eb" strokeWidth="18" />
      {total > 0 && parts.filter((p) => p.v > 0).map((p, i) => {
        const len = (p.v / total) * C;
        const el = <circle key={i} cx="70" cy="70" r={R} fill="none" stroke={p.c} strokeWidth="18" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} transform="rotate(-90 70 70)" />;
        offset += len;
        return el;
      })}
      <text x="70" y="68" textAnchor="middle" fontSize="22" fontWeight="700" fill="#0b2a5f">{total.toLocaleString()}</text>
      <text x="70" y="86" textAnchor="middle" fontSize="10" fill="#6b7280">E-invoices</text>
    </svg>
  );
}
