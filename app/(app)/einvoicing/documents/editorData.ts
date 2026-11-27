import { prisma } from "@/lib/prisma";
import { getOrCreateEInvoiceSetup, isoDate } from "@/lib/einvoicing/server";

// Everything the document editor's pickers need.
export async function editorData(companyId: string) {
  const [setup, company, customers, products, invoices, branches] = await Promise.all([
    getOrCreateEInvoiceSetup(companyId),
    prisma.company.findUnique({ where: { id: companyId }, select: { registrationType: true } }),
    prisma.customer.findMany({ where: { companyId, isActive: true }, orderBy: { tradeName: "asc" }, select: { id: true, code: true, tradeName: true, registeredName: true, tin: true, address: true, city: true, province: true, email: true, paymentTerms: true } }),
    prisma.eInvoiceProduct.findMany({ where: { companyId, isActive: true }, orderBy: { code: "asc" }, select: { id: true, code: true, name: true, unit: true, unitPrice: true, vatType: true } }),
    prisma.eInvoice.findMany({ where: { companyId, type: "INVOICE", status: "ISSUED" }, orderBy: { date: "desc" }, take: 500, select: { id: true, number: true, date: true, buyerName: true, buyerTin: true, buyerAddress: true, buyerEmail: true, customerId: true, totalAmount: true } }),
    prisma.location.findMany({ where: { companyId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return {
    pricesIncludeVat: setup.pricesIncludeVat,
    defaultTerms: setup.defaultTerms ?? "",
    nonVat: company?.registrationType === "NON_VAT",
    customers: customers.map((c) => ({ id: c.id, label: `${c.tradeName} (${c.code})`, name: c.registeredName || c.tradeName, tin: c.tin ?? "", address: [c.address, c.city, c.province].filter(Boolean).join(", "), email: c.email ?? "", terms: c.paymentTerms ?? "" })),
    products: products.map((p) => ({ id: p.id, label: `${p.code} · ${p.name}`, name: p.name, unit: p.unit ?? "", unitPrice: Number(p.unitPrice), vatType: p.vatType })),
    invoices: invoices.map((i) => ({ id: i.id, label: `${i.number} · ${i.buyerName} · ₱${Number(i.totalAmount).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`, date: isoDate(i.date), customerId: i.customerId, buyerName: i.buyerName, buyerTin: i.buyerTin ?? "", buyerAddress: i.buyerAddress ?? "", buyerEmail: i.buyerEmail ?? "" })),
    branches,
  };
}
export type EditorData = Awaited<ReturnType<typeof editorData>>;
