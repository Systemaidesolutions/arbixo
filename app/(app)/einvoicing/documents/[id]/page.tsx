import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentCompany } from "@/lib/currentUser";
import { prisma } from "@/lib/prisma";
import { getOrCreateEInvoiceSetup, isoDate } from "@/lib/einvoicing/server";
import { TYPE_LABEL, VAT_LABEL, type EVatType } from "@/lib/einvoicing/compute";
import { editorData } from "../editorData";
import { DocumentEditor } from "../DocumentEditor";
import { DocumentActions } from "./DocumentActions";
import { DocStatusBadge, EisBadge } from "../../EisBadge";

export const dynamic = "force-dynamic";

const n = (v: unknown) => Number(v ?? 0);
const money = (v: number) => v.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt = (d: Date) => d.toLocaleDateString("en-PH", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
const fmtTime = (d: Date) => d.toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" });

export default async function DocumentPage({ params }: { params: { id: string } }) {
  const company = await getCurrentCompany();
  if (!company) notFound();
  const doc = await prisma.eInvoice.findFirst({
    where: { id: params.id, companyId: company.id },
    include: {
      lines: { orderBy: { lineNo: "asc" } },
      refInvoice: { select: { id: true, number: true, date: true } },
      notes: { select: { id: true, number: true, type: true, status: true, totalAmount: true, date: true }, orderBy: { date: "asc" } },
      submissions: { orderBy: { attempt: "desc" } },
    },
  });
  if (!doc) notFound();

  if (doc.status === "DRAFT") {
    const data = await editorData(company.id);
    return (
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
        <DocumentEditor
          data={data}
          type={doc.type}
          refId={null}
          initial={{
            id: doc.id, type: doc.type, date: isoDate(doc.date), dueDate: doc.dueDate ? isoDate(doc.dueDate) : "", customerId: doc.customerId ?? "",
            buyerName: doc.buyerName, buyerTin: doc.buyerTin ?? "", buyerAddress: doc.buyerAddress ?? "", buyerEmail: doc.buyerEmail ?? "",
            refInvoiceId: doc.refInvoiceId ?? "", reason: doc.reason ?? "", terms: doc.terms ?? "", remarks: doc.remarks ?? "", locationId: doc.locationId ?? "",
            lines: doc.lines.map((l) => ({
              productId: l.productId ?? "", description: l.description, unit: l.unit ?? "", quantity: String(n(l.quantity)), unitPrice: String(n(l.unitPrice)),
              discount: n(l.discount) ? String(n(l.discount)) : "", vatType: l.vatType as EVatType,
            })),
          }}
        />
        <div className="mt-6 border-t border-neutral-200 pt-4">
          <DocumentActions id={doc.id} number="this draft" status="DRAFT" eisStatus="NOT_SUBMITTED" type={doc.type} draftOnly />
        </div>
      </main>
    );
  }

  const setup = await getOrCreateEInvoiceSetup(company.id);
  const eisBox = doc.eisStatus === "ACKNOWLEDGED" ? "border-green-200 bg-green-50" : doc.eisStatus === "FAILED" ? "border-red-200 bg-red-50" : "border-amber-200 bg-amber-50";
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-wide text-neutral-500">{TYPE_LABEL[doc.type]}</div>
          <h1 className="font-mono text-2xl font-semibold text-brand-navy">{doc.number}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
            <DocStatusBadge status={doc.status} />
            {doc.status === "ISSUED" && <EisBadge status={doc.eisStatus} />}
            <span className="text-neutral-500">Dated {fmt(doc.date)}{doc.dueDate ? ` · due ${fmt(doc.dueDate)}` : ""}</span>
          </div>
        </div>
        <DocumentActions id={doc.id} number={doc.number} status={doc.status} eisStatus={doc.eisStatus} type={doc.type} />
      </div>

      {doc.status === "CANCELLED" && (
        <p className="mt-4 rounded bg-neutral-100 px-3 py-2 text-sm text-neutral-700">Cancelled {doc.cancelledAt ? fmtTime(doc.cancelledAt) : ""}: {doc.cancelReason}</p>
      )}

      {doc.status === "ISSUED" && (
        <section className={`mt-4 rounded-lg border p-3 text-sm ${eisBox}`}>
          <div className="font-medium text-neutral-800">BIR e-invoicing</div>
          {doc.eisStatus === "ACKNOWLEDGED" && (
            <p className="mt-1 text-neutral-700">
              Acknowledged {doc.eisAckAt ? fmtTime(doc.eisAckAt) : ""}. Acknowledgement no. <b className="font-mono">{doc.eisAckNo}</b>
              {doc.eisSubmissionId && <> · submission <span className="font-mono">{doc.eisSubmissionId}</span></>}
            </p>
          )}
          {doc.eisStatus === "FAILED" && <p className="mt-1 text-red-700">{doc.eisError}</p>}
          {doc.eisStatus === "NOT_SUBMITTED" && <p className="mt-1 text-neutral-700">Not yet submitted to the BIR. Press <b>Submit to BIR</b>, or submit several at once from BIR e-invoice submission.</p>}
          {doc.eisStatus === "PROCESSING" && <p className="mt-1 text-neutral-700">Sent, waiting for the BIR acknowledgement.</p>}
          {setup.eisMode === "TEST" && <p className="mt-1 text-xs text-amber-700">TEST mode: handled by the built-in simulator, not sent to the BIR.</p>}
        </section>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <section className="rounded-lg border border-neutral-200 bg-white p-4 text-sm">
          <div className="text-xs font-medium uppercase text-neutral-500">Buyer</div>
          <div className="mt-1 font-medium text-neutral-900">{doc.buyerName}</div>
          {doc.buyerTin && <div className="text-neutral-600">TIN {doc.buyerTin}</div>}
          {doc.buyerAddress && <div className="text-neutral-600">{doc.buyerAddress}</div>}
          {doc.buyerEmail && <div className="text-neutral-600">{doc.buyerEmail}</div>}
        </section>
        <section className="rounded-lg border border-neutral-200 bg-white p-4 text-sm">
          {doc.refInvoice && (
            <div>
              Adjusts invoice <Link href={`/einvoicing/documents/${doc.refInvoice.id}`} className="font-mono text-brand-blue hover:underline">{doc.refInvoice.number}</Link> ({fmt(doc.refInvoice.date)})
            </div>
          )}
          {doc.reason && <div className="text-neutral-700">Reason: {doc.reason}</div>}
          {doc.terms && <div className="text-neutral-700">Terms: {doc.terms}</div>}
          {doc.remarks && <div className="text-neutral-700">Remarks: {doc.remarks}</div>}
          {doc.issuedAt && <div className="text-neutral-500">Issued {fmtTime(doc.issuedAt)}</div>}
          {doc.notes.length > 0 && (
            <div className="mt-2">
              <div className="text-xs font-medium uppercase text-neutral-500">Credit / debit notes</div>
              {doc.notes.map((x) => (
                <div key={x.id}>
                  <Link href={`/einvoicing/documents/${x.id}`} className="font-mono text-xs text-brand-blue hover:underline">{x.status === "DRAFT" ? "Draft" : x.number}</Link>{" "}
                  {TYPE_LABEL[x.type]} · ₱{money(n(x.totalAmount))} {x.status !== "ISSUED" && <span className="text-xs text-neutral-400">({x.status.toLowerCase()})</span>}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="mt-4 overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs text-neutral-600">
            <tr>
              <th className="px-3 py-2">#</th><th className="px-3 py-2 font-medium">Description</th><th className="px-3 py-2 text-right font-medium">Qty</th>
              <th className="px-3 py-2 text-right font-medium">Unit price</th><th className="px-3 py-2 text-right font-medium">Discount</th><th className="px-3 py-2 font-medium">VAT</th>
              <th className="px-3 py-2 text-right font-medium">Net</th><th className="px-3 py-2 text-right font-medium">VAT amt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {doc.lines.map((l) => (
              <tr key={l.id}>
                <td className="px-3 py-2 text-xs text-neutral-400">{l.lineNo}</td>
                <td className="px-3 py-2">{l.description}</td>
                <td className="px-3 py-2 text-right font-mono">{n(l.quantity)} {l.unit}</td>
                <td className="px-3 py-2 text-right font-mono">{money(n(l.unitPrice))}</td>
                <td className="px-3 py-2 text-right font-mono">{n(l.discount) ? money(n(l.discount)) : ""}</td>
                <td className="px-3 py-2 text-xs">{VAT_LABEL[l.vatType as EVatType] ?? l.vatType}</td>
                <td className="px-3 py-2 text-right font-mono">{money(n(l.netAmount))}</td>
                <td className="px-3 py-2 text-right font-mono">{money(n(l.vatAmount))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="ml-auto grid w-72 grid-cols-[1fr_auto] gap-x-6 gap-y-0.5 border-t border-neutral-200 p-3 text-sm">
          <dt className="text-neutral-500">VATable sales</dt><dd className="text-right font-mono">{money(n(doc.vatableSales))}</dd>
          <dt className="text-neutral-500">Zero-rated sales</dt><dd className="text-right font-mono">{money(n(doc.zeroRatedSales))}</dd>
          <dt className="text-neutral-500">VAT-exempt sales</dt><dd className="text-right font-mono">{money(n(doc.vatExemptSales))}</dd>
          <dt className="text-neutral-500">VAT (12%)</dt><dd className="text-right font-mono">{money(n(doc.vatAmount))}</dd>
          <dt className="font-semibold">Total</dt><dd className="text-right font-mono font-semibold">₱{money(n(doc.totalAmount))}</dd>
        </dl>
      </div>

      {doc.submissions.length > 0 && (
        <section className="mt-5">
          <h2 className="text-sm font-medium text-neutral-800">Submission history</h2>
          <div className="mt-2 space-y-2">
            {doc.submissions.map((s) => (
              <details key={s.id} className="rounded border border-neutral-200 bg-white p-2 text-sm">
                <summary className="flex cursor-pointer flex-wrap items-center gap-2">
                  <span className="text-xs text-neutral-500">Attempt {s.attempt} · {fmtTime(s.createdAt)} · {s.mode}</span>
                  <EisBadge status={s.status} />
                  <span className="text-xs text-neutral-700">{s.message}</span>
                </summary>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <pre className="max-h-72 overflow-auto rounded bg-neutral-50 p-2 text-[11px]">{JSON.stringify(s.request, null, 2)}</pre>
                  <pre className="max-h-72 overflow-auto rounded bg-neutral-50 p-2 text-[11px]">{JSON.stringify(s.response, null, 2)}</pre>
                </div>
              </details>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
