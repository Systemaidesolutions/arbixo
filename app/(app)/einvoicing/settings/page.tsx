import { getCurrentCompany, getCurrentCapability } from "@/lib/currentUser";
import { getOrCreateEInvoiceSetup } from "@/lib/einvoicing/server";
import { normalizeTin } from "@/lib/einvoicing/compute";
import { SettingsClient } from "./SettingsClient";

export const dynamic = "force-dynamic";

export default async function EInvoicingSettingsPage() {
  const company = await getCurrentCompany();
  const capability = await getCurrentCapability();
  if (!company) return <main className="mx-auto max-w-6xl px-4 py-8"><p className="text-neutral-600">Complete company setup first.</p></main>;
  const s = await getOrCreateEInvoiceSetup(company.id);
  const missing = [
    !normalizeTin(company.tin) && "TIN",
    !(company.registeredName || company.tradeName) && "registered name",
    !company.businessAddress && "business address",
  ].filter(Boolean) as string[];
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-8">
      <h1 className="text-xl font-medium text-neutral-900">E-invoicing settings</h1>
      <p className="mt-1 text-sm text-neutral-500">Number series, VAT pricing and the BIR EIS connection for this company.</p>
      {missing.length > 0 && (
        <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          Company details are missing the {missing.join(", ")}. The BIR rejects e-invoices without them. <a href="/company/setup" className="underline">Fix in Company details</a>.
        </p>
      )}
      <SettingsClient
        canEdit={Boolean(capability?.canPost)}
        seller={{ name: company.registeredName || company.tradeName, tin: normalizeTin(company.tin) ?? company.tin ?? "", vat: company.registrationType === "VAT" }}
        initial={{
          invoicePrefix: s.invoicePrefix, creditNotePrefix: s.creditNotePrefix, debitNotePrefix: s.debitNotePrefix,
          nextInvoiceNo: s.nextInvoiceNo, nextCreditNoteNo: s.nextCreditNoteNo, nextDebitNoteNo: s.nextDebitNoteNo,
          pricesIncludeVat: s.pricesIncludeVat, defaultTerms: s.defaultTerms ?? "", footerNote: s.footerNote ?? "",
          eisMode: s.eisMode === "LIVE" ? "LIVE" : "TEST", eisAccreditationNo: s.eisAccreditationNo ?? "", eisClientId: s.eisClientId ?? "", autoSubmit: s.autoSubmit,
        }}
      />
    </main>
  );
}
