import { getCurrentCompany, getCurrentCapability } from "@/lib/currentUser";
import { prisma } from "@/lib/prisma";
import { CustomersClient } from "./CustomersClient";

export const dynamic = "force-dynamic";

// Customers for e-invoicing: the same customer master Accounting uses, with a
// simpler form (name, TIN, address, contact) that fills the buyer on invoices.
export default async function CustomersPage() {
  const company = await getCurrentCompany();
  const capability = await getCurrentCapability();
  if (!company) return <main className="mx-auto max-w-6xl px-4 py-8"><p className="text-neutral-600">Complete company setup first.</p></main>;
  const [rows, totals] = await Promise.all([
    prisma.customer.findMany({ where: { companyId: company.id }, orderBy: { tradeName: "asc" } }),
    prisma.eInvoice.groupBy({ by: ["customerId"], where: { companyId: company.id, status: "ISSUED", type: "INVOICE" }, _count: true, _sum: { totalAmount: true } }),
  ]);
  const byId = new Map(totals.map((t) => [t.customerId, t]));
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
      <h1 className="text-xl font-medium text-neutral-900">Customers</h1>
      <p className="mt-1 max-w-3xl text-sm text-neutral-500">
        Buyers you issue e-invoices to. This is the same customer list as ARbixo Accounting. A TIN is needed for VAT-registered buyers.
      </p>
      <CustomersClient
        canEdit={Boolean(capability?.canPost)}
        rows={rows.map((c) => ({
          id: c.id, code: c.code, name: c.registeredName || c.tradeName, kind: c.taxClassification === "INDIVIDUAL" ? "INDIVIDUAL" : "COMPANY",
          tin: c.tin ?? "", address: c.address ?? "", city: c.city ?? "", province: c.province ?? "", zipCode: c.zipCode ?? "", email: c.email ?? "",
          phone: c.cellNo ?? c.telNo ?? "", paymentTerms: c.paymentTerms ?? "", vatRegistered: c.registrationType === "VAT", government: c.customerType === "GOVERNMENT",
          isActive: c.isActive, invoices: byId.get(c.id)?._count ?? 0, sales: Number(byId.get(c.id)?._sum.totalAmount ?? 0),
        }))}
      />
    </main>
  );
}
