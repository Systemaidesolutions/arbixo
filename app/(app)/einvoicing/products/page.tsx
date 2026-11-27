import { getCurrentCompany, getCurrentCapability } from "@/lib/currentUser";
import { prisma } from "@/lib/prisma";
import { ProductsClient } from "./ProductsClient";

export const dynamic = "force-dynamic";

// Products & services catalog for e-invoice lines (price, unit, VAT type).
export default async function ProductsPage() {
  const company = await getCurrentCompany();
  const capability = await getCurrentCapability();
  if (!company) return <main className="mx-auto max-w-6xl px-4 py-8"><p className="text-neutral-600">Complete company setup first.</p></main>;
  const rows = await prisma.eInvoiceProduct.findMany({ where: { companyId: company.id }, orderBy: { code: "asc" } });
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
      <h1 className="text-xl font-medium text-neutral-900">Products &amp; services</h1>
      <p className="mt-1 max-w-3xl text-sm text-neutral-500">What you sell. Picking one on an invoice line fills in the description, unit, price and VAT type.</p>
      <ProductsClient
        canEdit={Boolean(capability?.canPost)}
        nonVat={company.registrationType === "NON_VAT"}
        rows={rows.map((p) => ({ id: p.id, code: p.code, name: p.name, description: p.description ?? "", unit: p.unit ?? "", unitPrice: String(Number(p.unitPrice)), vatType: p.vatType, isService: p.isService, isActive: p.isActive }))}
      />
    </main>
  );
}
