// ARbixo E-Invoicing: server-side workflow.
//   DRAFT ──issue──▶ ISSUED (number assigned) ──submit──▶ EIS ACKNOWLEDGED / FAILED
//                       └──cancel──▶ CANCELLED (only before the BIR acknowledged it)
// Drafts are freely editable; an issued document is locked (correct it with a
// credit or debit note).
import { prisma } from "@/lib/prisma";
import { effectiveCompanyId, getCurrentUserRecord, resolvePoster } from "@/lib/currentUser";
import { resolveActiveCompanyApps } from "@/lib/userCompanyAccess";
import type { EInvoiceSetup, EInvoiceType, Prisma } from "@prisma/client";
import { computeTotals, isVatType, normalizeTin, type EVatType } from "./compute";
import { submitToEis, type EisPayload } from "./eis";

export type EAuth = { ok: true; companyId: string; userId: string } | { ok: false; status: number; error: string };

/** Guard for e-invoicing API routes: the E-Invoicing app in the active company, with posting rights. */
export async function einvoicingAuth(need: "canPost" | "canCancel" = "canPost"): Promise<EAuth> {
  const me = await getCurrentUserRecord();
  if (me && !(await resolveActiveCompanyApps(me)).includes("einvoicing")) {
    return { ok: false, status: 403, error: "You don't have access to ARbixo E-Invoicing in this company. Ask your administrator." };
  }
  const companyId = await effectiveCompanyId();
  if (!companyId) return { ok: false, status: 403, error: "No company selected." };
  const auth = await resolvePoster(companyId, need);
  if (!auth.ok) return auth;
  return { ok: true, companyId, userId: auth.user.id };
}

export async function getOrCreateEInvoiceSetup(companyId: string): Promise<EInvoiceSetup> {
  return (await prisma.eInvoiceSetup.findUnique({ where: { companyId } })) ?? prisma.eInvoiceSetup.create({ data: { companyId } });
}

export const isoDate = (d: Date) => d.toISOString().slice(0, 10);
const n = (v: unknown) => (v == null ? 0 : Number(v));
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const text = (v: unknown, max: number) => {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
  return s || null;
};

export type DraftInput = {
  type: EInvoiceType; date: string; dueDate: string | null; customerId: string | null;
  buyerName: string; buyerTin: string | null; buyerAddress: string | null; buyerEmail: string | null;
  refInvoiceId: string | null; reason: string | null; terms: string | null; remarks: string | null; locationId: string | null;
  lines: { productId: string | null; description: string; unit: string | null; quantity: number; unitPrice: number; discount: number; vatType: EVatType }[];
};

/** Validates an editor body. Returns an error message or the clean draft. */
export function parseDraft(raw: Record<string, unknown>): DraftInput | string {
  const type = raw.type === "CREDIT_NOTE" || raw.type === "DEBIT_NOTE" ? raw.type : "INVOICE";
  const date = String(raw.date ?? "");
  if (!ISO.test(date)) return "Enter the date.";
  const dueRaw = String(raw.dueDate ?? "").trim();
  if (dueRaw && !ISO.test(dueRaw)) return "Enter a valid due date.";
  const buyerName = text(raw.buyerName, 200);
  if (!buyerName) return "Enter the customer (buyer) name.";
  const tinRaw = text(raw.buyerTin, 30);
  const buyerTin = tinRaw ? normalizeTin(tinRaw) : null;
  if (tinRaw && !buyerTin) return "The buyer TIN must have 9 digits plus the branch code, e.g. 123-456-789-00000.";
  const refInvoiceId = typeof raw.refInvoiceId === "string" && raw.refInvoiceId ? raw.refInvoiceId : null;
  if (type !== "INVOICE" && !refInvoiceId) return "Choose the invoice this note adjusts.";
  const rawLines = Array.isArray(raw.lines) ? (raw.lines as Record<string, unknown>[]) : [];
  const lines = rawLines
    .map((l) => ({
      productId: typeof l.productId === "string" && l.productId ? l.productId : null,
      description: text(l.description, 500) ?? "",
      unit: text(l.unit, 20),
      quantity: Number(l.quantity) || 0,
      unitPrice: Number(l.unitPrice) || 0,
      discount: Math.max(0, Number(l.discount) || 0),
      vatType: isVatType(l.vatType) ? l.vatType : ("VATABLE" as EVatType),
    }))
    .filter((l) => l.description || l.quantity || l.unitPrice);
  if (lines.length === 0) return "Add at least one line.";
  if (lines.length > 200) return "A document can have at most 200 lines.";
  for (const [i, l] of lines.entries()) {
    if (!l.description) return `Line ${i + 1}: enter a description.`;
    if (l.quantity <= 0) return `Line ${i + 1}: the quantity must be above zero.`;
    if (l.unitPrice < 0) return `Line ${i + 1}: the price can't be negative.`;
  }
  return {
    type, date, dueDate: dueRaw || null, customerId: typeof raw.customerId === "string" && raw.customerId ? raw.customerId : null,
    buyerName, buyerTin, buyerAddress: text(raw.buyerAddress, 300), buyerEmail: text(raw.buyerEmail, 120),
    refInvoiceId: type === "INVOICE" ? null : refInvoiceId, reason: text(raw.reason, 300), terms: text(raw.terms, 60), remarks: text(raw.remarks, 500),
    locationId: typeof raw.locationId === "string" && raw.locationId ? raw.locationId : null, lines,
  };
}

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** Creates or updates a draft. Returns the document id or an error. */
export async function saveDraft(companyId: string, userId: string, id: string | null, d: DraftInput): Promise<{ id: string } | { error: string; status: number }> {
  const setup = await getOrCreateEInvoiceSetup(companyId);
  if (d.customerId && !(await prisma.customer.count({ where: { id: d.customerId, companyId } }))) return { error: "Customer not found.", status: 404 };
  if (d.refInvoiceId) {
    const ref = await prisma.eInvoice.findFirst({ where: { id: d.refInvoiceId, companyId, type: "INVOICE" }, select: { status: true } });
    if (!ref) return { error: "The referenced invoice wasn't found.", status: 404 };
    if (ref.status !== "ISSUED") return { error: "A note can only adjust an issued invoice.", status: 400 };
  }
  if (d.locationId && !(await prisma.location.count({ where: { id: d.locationId, companyId } }))) return { error: "Branch not found.", status: 404 };
  const t = computeTotals(d.lines, setup.pricesIncludeVat);
  const head = {
    type: d.type, date: day(d.date), dueDate: d.dueDate ? day(d.dueDate) : null, customerId: d.customerId,
    buyerName: d.buyerName, buyerTin: d.buyerTin, buyerAddress: d.buyerAddress, buyerEmail: d.buyerEmail,
    refInvoiceId: d.refInvoiceId, reason: d.reason, terms: d.terms, remarks: d.remarks, locationId: d.locationId,
    vatableSales: t.vatableSales, zeroRatedSales: t.zeroRatedSales, vatExemptSales: t.vatExemptSales, vatAmount: t.vatAmount, discount: t.discount, totalAmount: t.totalAmount,
  };
  const lines = d.lines.map((l, i) => ({
    lineNo: i + 1, productId: l.productId, description: l.description, unit: l.unit, quantity: l.quantity, unitPrice: l.unitPrice,
    discount: l.discount, vatType: l.vatType, netAmount: t.lines[i].netAmount, vatAmount: t.lines[i].vatAmount,
  }));
  if (id) {
    const cur = await prisma.eInvoice.findFirst({ where: { id, companyId }, select: { status: true } });
    if (!cur) return { error: "Document not found.", status: 404 };
    if (cur.status !== "DRAFT") return { error: "Only drafts can be edited. Issue a credit or debit note to correct an issued invoice.", status: 400 };
    await prisma.$transaction([
      prisma.eInvoiceLine.deleteMany({ where: { eInvoiceId: id } }),
      prisma.eInvoice.update({ where: { id }, data: { ...head, lines: { create: lines } } }),
    ]);
    return { id };
  }
  const rec = await prisma.eInvoice.create({
    data: { ...head, companyId, number: `DRAFT-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 5).toUpperCase()}`, createdById: userId, lines: { create: lines } },
  });
  return { id: rec.id };
}

const SERIES: Record<EInvoiceType, { prefix: keyof EInvoiceSetup; next: "nextInvoiceNo" | "nextCreditNoteNo" | "nextDebitNoteNo" }> = {
  INVOICE: { prefix: "invoicePrefix", next: "nextInvoiceNo" },
  CREDIT_NOTE: { prefix: "creditNotePrefix", next: "nextCreditNoteNo" },
  DEBIT_NOTE: { prefix: "debitNotePrefix", next: "nextDebitNoteNo" },
};

/** Issues a draft: assigns the next number in its series and locks it. Submits right away when auto-submit is on. */
export async function issueDocument(companyId: string, userId: string, id: string) {
  const doc = await prisma.eInvoice.findFirst({ where: { id, companyId }, select: { id: true, status: true, type: true, date: true, totalAmount: true } });
  if (!doc) return { status: 404, error: "Document not found." };
  if (doc.status !== "DRAFT") return { status: 400, error: "This document is already issued or cancelled." };
  if (n(doc.totalAmount) <= 0) return { status: 400, error: "The total must be above zero before issuing." };
  await getOrCreateEInvoiceSetup(companyId);
  const s = SERIES[doc.type];
  let number: string;
  try {
  number = await prisma.$transaction(async (tx) => {
    const setup = await tx.eInvoiceSetup.update({ where: { companyId }, data: { [s.next]: { increment: 1 } } });
    const seq = (setup[s.next] as number) - 1;
    const no = `${setup[s.prefix] as string}-${doc.date.getUTCFullYear()}-${String(seq).padStart(6, "0")}`;
    await tx.eInvoice.update({ where: { id }, data: { number: no, status: "ISSUED", issuedAt: new Date() } });
    return no;
  });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return { status: 409, error: "That number is already used. Raise the next number in E-invoicing settings, then issue again." };
    throw e;
  }
  const setup = await getOrCreateEInvoiceSetup(companyId);
  if (setup.autoSubmit) await submitDocument(companyId, userId, id);
  return { status: 200, number };
}

export async function cancelDocument(companyId: string, id: string, reason: unknown) {
  const doc = await prisma.eInvoice.findFirst({ where: { id, companyId }, select: { status: true, eisStatus: true, number: true, _count: { select: { notes: { where: { status: "ISSUED" } } } } } });
  if (!doc) return { status: 404, error: "Document not found." };
  if (doc.status === "DRAFT") {
    await prisma.eInvoice.delete({ where: { id } });
    return { status: 200, deleted: true };
  }
  if (doc.status !== "ISSUED") return { status: 400, error: "This document is already cancelled." };
  if (doc.eisStatus === "ACKNOWLEDGED") return { status: 400, error: "The BIR already acknowledged this document. Issue a credit note instead of cancelling it." };
  if (doc._count.notes > 0) return { status: 400, error: "Issued credit/debit notes reference this invoice. Cancel those first." };
  const why = typeof reason === "string" ? reason.trim().slice(0, 300) : "";
  if (!why) return { status: 400, error: "Enter the reason for cancelling." };
  await prisma.eInvoice.update({ where: { id }, data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: why } });
  return { status: 200 };
}

/** Builds the EIS payload for an issued document. */
export async function buildPayload(companyId: string, id: string): Promise<EisPayload | null> {
  const doc = await prisma.eInvoice.findFirst({
    where: { id, companyId },
    include: { lines: { orderBy: { lineNo: "asc" } }, refInvoice: { select: { number: true, date: true } } },
  });
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!doc || !company) return null;
  const address = [company.businessAddress, company.city, company.province, company.zipCode].filter(Boolean).join(", ");
  return {
    documentType: doc.type,
    documentNo: doc.number,
    issueDate: isoDate(doc.date),
    seller: { tin: normalizeTin(company.tin), registeredName: company.registeredName || company.tradeName, address, vatRegistered: company.registrationType === "VAT" },
    buyer: { tin: doc.buyerTin, name: doc.buyerName, address: doc.buyerAddress },
    reference: doc.refInvoice ? { documentNo: doc.refInvoice.number, issueDate: isoDate(doc.refInvoice.date) } : null,
    reason: doc.reason,
    currency: "PHP",
    items: doc.lines.map((l) => ({
      lineNo: l.lineNo, description: l.description, unit: l.unit, quantity: n(l.quantity), unitPrice: n(l.unitPrice), discount: n(l.discount),
      vatType: l.vatType, netAmount: n(l.netAmount), vatAmount: n(l.vatAmount),
    })),
    totals: {
      vatableSales: n(doc.vatableSales), zeroRatedSales: n(doc.zeroRatedSales), vatExemptSales: n(doc.vatExemptSales),
      vatAmount: n(doc.vatAmount), discount: n(doc.discount), totalAmount: n(doc.totalAmount),
    },
  };
}

/** Sends an issued document to the EIS (or the TEST simulator) and records the attempt. */
export async function submitDocument(companyId: string, userId: string, id: string) {
  const doc = await prisma.eInvoice.findFirst({ where: { id, companyId }, select: { status: true, eisStatus: true, number: true } });
  if (!doc) return { status: 404, error: "Document not found." };
  if (doc.status !== "ISSUED") return { status: 400, error: `${doc.number}: only issued documents can be submitted.` };
  if (doc.eisStatus === "ACKNOWLEDGED") return { status: 400, error: `${doc.number} is already acknowledged by the BIR.` };
  const payload = await buildPayload(companyId, id);
  if (!payload) return { status: 404, error: "Document not found." };
  const setup = await getOrCreateEInvoiceSetup(companyId);
  const attempt = (await prisma.eisSubmission.count({ where: { eInvoiceId: id } })) + 1;
  await prisma.eInvoice.update({ where: { id }, data: { eisStatus: "PROCESSING", eisSubmittedAt: new Date(), eisError: null } });
  const r = await submitToEis(payload, setup.eisMode);
  await prisma.$transaction([
    prisma.eisSubmission.create({
      data: {
        companyId, eInvoiceId: id, attempt, mode: setup.eisMode, status: r.status, submissionId: r.submissionId, ackNo: r.ackNo, message: r.message,
        request: payload as unknown as Prisma.InputJsonValue, response: r.response as Prisma.InputJsonValue, createdById: userId,
      },
    }),
    prisma.eInvoice.update({
      where: { id },
      data: {
        eisStatus: r.status, eisSubmissionId: r.submissionId, eisAckNo: r.ackNo,
        eisAckAt: r.status === "ACKNOWLEDGED" ? new Date() : null, eisError: r.status === "FAILED" ? r.message : null,
      },
    }),
  ]);
  return { status: 200, eisStatus: r.status, message: r.message, ackNo: r.ackNo };
}
