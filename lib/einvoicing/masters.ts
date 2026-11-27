// Customers (the shared Customer master, simplified form) and the e-invoicing
// product & service catalog.
import { prisma } from "@/lib/prisma";
import { nextPartyCode } from "@/lib/numberSeriesServer";
import { isVatType, normalizeTin } from "./compute";

const text = (v: unknown, max: number) => {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
  return s || null;
};

export async function saveCustomer(companyId: string, id: string | null, raw: Record<string, unknown>) {
  const name = text(raw.name, 200);
  if (!name) return { status: 400, error: "Enter the customer name." };
  const tinRaw = text(raw.tin, 30);
  const tin = tinRaw ? normalizeTin(tinRaw) : null;
  if (tinRaw && !tin) return { status: 400, error: "The TIN must have 9 digits plus the branch code, e.g. 123-456-789-00000." };
  const isCompany = raw.kind !== "INDIVIDUAL";
  const data = {
    tradeName: name,
    registeredName: isCompany ? name : null,
    taxClassification: isCompany ? ("NON_INDIVIDUAL" as const) : ("INDIVIDUAL" as const),
    registrationType: raw.vatRegistered === false ? ("NON_VAT" as const) : ("VAT" as const),
    customerType: raw.government === true ? ("GOVERNMENT" as const) : ("PRIVATE" as const),
    tin,
    address: text(raw.address, 300),
    city: text(raw.city, 80),
    province: text(raw.province, 80),
    zipCode: text(raw.zipCode, 10),
    email: text(raw.email, 120),
    cellNo: text(raw.phone, 40),
    paymentTerms: text(raw.paymentTerms, 60),
    isActive: raw.isActive !== false,
  };
  if (id) {
    const cur = await prisma.customer.findFirst({ where: { id, companyId }, select: { id: true } });
    if (!cur) return { status: 404, error: "Customer not found." };
    await prisma.customer.update({ where: { id }, data });
    return { status: 200, id };
  }
  const code = await nextPartyCode(companyId, "customer");
  const rec = await prisma.customer.create({ data: { ...data, companyId, code } });
  return { status: 201, id: rec.id };
}

export async function saveProduct(companyId: string, id: string | null, raw: Record<string, unknown>) {
  const code = text(raw.code, 30)?.toUpperCase();
  const name = text(raw.name, 200);
  if (!code) return { status: 400, error: "Enter a product code." };
  if (!name) return { status: 400, error: "Enter the product or service name." };
  const unitPrice = Number(raw.unitPrice);
  if (!Number.isFinite(unitPrice) || unitPrice < 0) return { status: 400, error: "Enter a valid price." };
  const data = {
    code, name, description: text(raw.description, 500), unit: text(raw.unit, 20), unitPrice,
    vatType: isVatType(raw.vatType) ? raw.vatType : "VATABLE", isService: raw.isService === true, isActive: raw.isActive !== false,
  };
  const dup = await prisma.eInvoiceProduct.findFirst({ where: { companyId, code, ...(id ? { NOT: { id } } : {}) }, select: { id: true } });
  if (dup) return { status: 409, error: `Code ${code} is already used.` };
  if (id) {
    const cur = await prisma.eInvoiceProduct.findFirst({ where: { id, companyId }, select: { id: true } });
    if (!cur) return { status: 404, error: "Product not found." };
    await prisma.eInvoiceProduct.update({ where: { id }, data });
    return { status: 200, id };
  }
  const rec = await prisma.eInvoiceProduct.create({ data: { ...data, companyId } });
  return { status: 201, id: rec.id };
}
