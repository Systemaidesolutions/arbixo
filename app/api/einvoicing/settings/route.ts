import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { einvoicingAuth, getOrCreateEInvoiceSetup } from "@/lib/einvoicing/server";

const PREFIX = /^[A-Z0-9]{1,6}$/;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);

// E-invoicing settings: number series, VAT pricing, EIS connection.
export async function PUT(request: NextRequest) {
  const auth = await einvoicingAuth();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const b = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  await getOrCreateEInvoiceSetup(auth.companyId);
  const data: Record<string, unknown> = {};
  for (const k of ["invoicePrefix", "creditNotePrefix", "debitNotePrefix"] as const) {
    if (!(k in b)) continue;
    const v = String(b[k] ?? "").trim().toUpperCase();
    if (!PREFIX.test(v)) return NextResponse.json({ error: "Prefixes are 1–6 letters or digits, e.g. SI." }, { status: 400 });
    data[k] = v;
  }
  for (const k of ["nextInvoiceNo", "nextCreditNoteNo", "nextDebitNoteNo"] as const) {
    if (!(k in b)) continue;
    const v = Math.round(Number(b[k]));
    if (!Number.isFinite(v) || v < 1 || v > 99999999) return NextResponse.json({ error: "Next numbers must be 1 or more." }, { status: 400 });
    data[k] = v;
  }
  for (const k of ["pricesIncludeVat", "autoSubmit"] as const) if (typeof b[k] === "boolean") data[k] = b[k];
  if ("eisMode" in b) {
    if (b.eisMode !== "TEST" && b.eisMode !== "LIVE") return NextResponse.json({ error: "Choose TEST or LIVE." }, { status: 400 });
    data.eisMode = b.eisMode;
  }
  if ("defaultTerms" in b) data.defaultTerms = text(b.defaultTerms, 60);
  if ("footerNote" in b) data.footerNote = text(b.footerNote, 300);
  if ("eisAccreditationNo" in b) data.eisAccreditationNo = text(b.eisAccreditationNo, 60);
  if ("eisClientId" in b) data.eisClientId = text(b.eisClientId, 120);
  // Lowering a next number below one already used makes issuing fail with a
  // "number already used" message (numbers are unique per company).
  const setup = await prisma.eInvoiceSetup.update({ where: { companyId: auth.companyId }, data });
  return NextResponse.json({ setup });
}
