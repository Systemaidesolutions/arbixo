import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { einvoicingAuth, isoDate } from "@/lib/einvoicing/server";
import { TYPE_LABEL } from "@/lib/einvoicing/compute";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const csv = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// E-invoice register as CSV (issued documents in the date range; credit notes negative).
export async function GET(request: NextRequest) {
  const auth = await einvoicingAuth();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const from = request.nextUrl.searchParams.get("from") ?? "";
  const to = request.nextUrl.searchParams.get("to") ?? "";
  if (!ISO.test(from) || !ISO.test(to)) return NextResponse.json({ error: "from and to must be YYYY-MM-DD." }, { status: 400 });
  const docs = await prisma.eInvoice.findMany({
    where: { companyId: auth.companyId, status: "ISSUED", date: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) } },
    orderBy: [{ date: "asc" }, { number: "asc" }],
  });
  const head = ["Date", "Number", "Type", "Customer", "Customer TIN", "VATable sales", "Zero-rated sales", "VAT-exempt sales", "VAT", "Total", "BIR status", "BIR acknowledgement no."];
  const lines = docs.map((x) => {
    const s = x.type === "CREDIT_NOTE" ? -1 : 1;
    const amt = (v: unknown) => (s * Number(v)).toFixed(2);
    return [isoDate(x.date), x.number, TYPE_LABEL[x.type], x.buyerName, x.buyerTin, amt(x.vatableSales), amt(x.zeroRatedSales), amt(x.vatExemptSales), amt(x.vatAmount), amt(x.totalAmount), x.eisStatus, x.eisAckNo].map(csv).join(",");
  });
  return new NextResponse([head.join(","), ...lines].join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="e-invoice-register-${from}-to-${to}.csv"` },
  });
}
