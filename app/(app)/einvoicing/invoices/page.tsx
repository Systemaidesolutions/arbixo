import Link from "next/link";
import { getCurrentCompany } from "@/lib/currentUser";
import { DocumentList } from "../DocumentList";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: { tab?: string; q?: string } }) {
  const company = await getCurrentCompany();
  if (!company) return <main className="mx-auto max-w-6xl px-4 py-8"><p className="text-neutral-600">Complete company setup first.</p></main>;
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-medium text-neutral-900">Sales invoices</h1>
          <p className="mt-1 max-w-3xl text-sm text-neutral-500">BIR-compliant sales invoices. Drafts can be edited; issuing assigns the next invoice number and locks it for submission to the BIR.</p>
        </div>
        <div className="flex gap-2">
          
          <Link href="/einvoicing/documents/new" className="rounded bg-brand-navy px-3 py-1.5 text-sm text-white hover:bg-brand-navyLight">+ New sales invoice</Link>
        </div>
      </div>
      <DocumentList companyId={company.id} types={["INVOICE"]} basePath="/einvoicing/invoices" searchParams={searchParams} />
    </main>
  );
}
