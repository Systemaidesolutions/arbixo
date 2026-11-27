import { notFound } from "next/navigation";
import { getCurrentCompany } from "@/lib/currentUser";
import { prisma } from "@/lib/prisma";
import { getOrCreateEInvoiceSetup } from "@/lib/einvoicing/server";
import { normalizeTin, VAT_LABEL, type EVatType } from "@/lib/einvoicing/compute";
import { PrintControls } from "@/components/PrintControls";
import { InvoiceQr } from "./InvoiceQr";

export const dynamic = "force-dynamic";

const n = (v: unknown) => Number(v ?? 0);
const money = (v: number) => v.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt = (d: Date) => d.toLocaleDateString("en-PH", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });
const TITLE = { INVOICE: "SALES INVOICE", CREDIT_NOTE: "CREDIT NOTE", DEBIT_NOTE: "DEBIT NOTE" } as const;

// Printable e-invoice (browser print / save as PDF).
export default async function PrintDocument({ params }: { params: { id: string } }) {
  const company = await getCurrentCompany();
  if (!company) notFound();
  const doc = await prisma.eInvoice.findFirst({
    where: { id: params.id, companyId: company.id },
    include: { lines: { orderBy: { lineNo: "asc" } }, refInvoice: { select: { number: true, date: true } } },
  });
  if (!doc) notFound();
  const setup = await getOrCreateEInvoiceSetup(company.id);
  const vat = company.registrationType === "VAT";
  const address = [company.businessAddress, company.city, company.province, company.zipCode].filter(Boolean).join(", ");
  const qr = [doc.number, normalizeTin(company.tin) ?? "", doc.date.toISOString().slice(0, 10), n(doc.totalAmount).toFixed(2), doc.eisAckNo ?? ""].join("|");

  return (
    <div className="mx-auto max-w-3xl bg-white p-8 text-[13px] text-neutral-900 print:p-0">
      <PrintControls auto={false} />
      {doc.status === "DRAFT" && <div className="mb-3 rounded bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-800">DRAFT, not valid as an invoice</div>}
      {doc.status === "CANCELLED" && <div className="mb-3 rounded bg-red-50 px-3 py-2 text-center text-xs font-medium text-red-700">CANCELLED: {doc.cancelReason}</div>}
      <header className="flex items-start justify-between gap-4 border-b-2 border-neutral-800 pb-3">
        <div className="flex items-start gap-3">
          {company.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={company.logoUrl} alt="" className="h-14 w-auto max-w-[120px] object-contain" />
          )}
          <div>
            <div className="text-base font-bold uppercase">{company.registeredName || company.tradeName}</div>
            {company.registeredName && company.tradeName !== company.registeredName && <div>{company.tradeName}</div>}
            <div className="text-neutral-700">{address}</div>
            <div className="text-neutral-700">{vat ? "VAT Reg. TIN" : "Non-VAT Reg. TIN"} {normalizeTin(company.tin) ?? company.tin}</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold">{TITLE[doc.type]}</div>
          <div className="font-mono text-sm">No. {doc.status === "DRAFT" ? "—" : doc.number}</div>
          <div>Date: {fmt(doc.date)}</div>
          {doc.dueDate && <div>Due: {fmt(doc.dueDate)}</div>}
        </div>
      </header>

      <section className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
        <span className="text-neutral-500">Sold to:</span><b>{doc.buyerName}</b>
        <span className="text-neutral-500">TIN:</span><span>{doc.buyerTin ?? "—"}</span>
        <span className="text-neutral-500">Address:</span><span>{doc.buyerAddress ?? "—"}</span>
        {doc.terms && (<><span className="text-neutral-500">Terms:</span><span>{doc.terms}</span></>)}
        {doc.refInvoice && (<><span className="text-neutral-500">Reference:</span><span>Sales invoice {doc.refInvoice.number} dated {fmt(doc.refInvoice.date)}{doc.reason ? ` · ${doc.reason}` : ""}</span></>)}
      </section>

      <table className="mt-4 w-full border-collapse text-[12px]">
        <thead>
          <tr className="border-y border-neutral-800 text-left">
            <th className="py-1.5 pr-2">Description</th><th className="py-1.5 pr-2 text-right">Qty</th><th className="py-1.5 pr-2">Unit</th>
            <th className="py-1.5 pr-2 text-right">Unit price</th><th className="py-1.5 pr-2 text-right">Discount</th><th className="py-1.5 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {doc.lines.map((l) => (
            <tr key={l.id} className="border-b border-neutral-200 align-top">
              <td className="py-1 pr-2">{l.description}{l.vatType !== "VATABLE" && <span className="ml-1 text-[10px] text-neutral-500">({VAT_LABEL[l.vatType as EVatType]})</span>}</td>
              <td className="py-1 pr-2 text-right font-mono">{n(l.quantity)}</td>
              <td className="py-1 pr-2">{l.unit}</td>
              <td className="py-1 pr-2 text-right font-mono">{money(n(l.unitPrice))}</td>
              <td className="py-1 pr-2 text-right font-mono">{n(l.discount) ? money(n(l.discount)) : ""}</td>
              <td className="py-1 text-right font-mono">{money(n(l.netAmount) + n(l.vatAmount))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-3 flex items-start justify-between gap-6">
        <div className="text-[11px] text-neutral-600">
          {doc.eisAckNo ? (
            <div className="flex items-start gap-3">
              <InvoiceQr value={qr} />
              <div>
                <div className="font-medium text-neutral-800">BIR EIS acknowledgement</div>
                <div className="font-mono">{doc.eisAckNo}</div>
                {setup.eisMode === "TEST" && <div className="text-amber-700">TEST acknowledgement, not from the BIR</div>}
              </div>
            </div>
          ) : doc.status === "ISSUED" ? <div>Not yet acknowledged by the BIR EIS.</div> : null}
          {doc.remarks && <div className="mt-2">Remarks: {doc.remarks}</div>}
        </div>
        <dl className="grid w-72 shrink-0 grid-cols-[1fr_auto] gap-x-4 gap-y-0.5">
          <dt>VATable sales</dt><dd className="text-right font-mono">{money(n(doc.vatableSales))}</dd>
          <dt>VAT-exempt sales</dt><dd className="text-right font-mono">{money(n(doc.vatExemptSales))}</dd>
          <dt>Zero-rated sales</dt><dd className="text-right font-mono">{money(n(doc.zeroRatedSales))}</dd>
          <dt>VAT amount (12%)</dt><dd className="text-right font-mono">{money(n(doc.vatAmount))}</dd>
          <dt className="border-t border-neutral-800 pt-1 font-bold">TOTAL AMOUNT DUE</dt><dd className="border-t border-neutral-800 pt-1 text-right font-mono font-bold">₱{money(n(doc.totalAmount))}</dd>
        </dl>
      </div>

      <div className="mt-10 grid grid-cols-2 gap-10 text-center text-[11px] text-neutral-600">
        <div className="border-t border-neutral-500 pt-1">Authorized signature</div>
        <div className="border-t border-neutral-500 pt-1">Received by / date</div>
      </div>
      {setup.footerNote && <p className="mt-6 text-center text-[10px] text-neutral-500">{setup.footerNote}</p>}
      {setup.eisAccreditationNo && <p className="mt-1 text-center text-[10px] text-neutral-500">EIS accreditation no. {setup.eisAccreditationNo}</p>}
    </div>
  );
}
