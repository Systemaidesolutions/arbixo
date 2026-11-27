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
          <h1 className="text-xl font-medium text-neutral-900">Credit / debit notes</h1>
          <p className="mt-1 max-w-3xl text-sm text-neutral-500">Credit notes reduce and debit notes add to an issued invoice, for returns, discounts, price corrections or additional charges.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/einvoicing/documents/new?type=DEBIT_NOTE" className="rounded border border-brand-navy px-3 py-1.5 text-sm text-brand-navy hover:bg-blue-50">+ New debit note</Link>
          <Link href="/einvoicing/documents/new?type=CREDIT_NOTE" className="rounded bg-brand-navy px-3 py-1.5 text-sm text-white hover:bg-brand-navyLight">+ New credit note</Link>
        </div>
      </div>
      <DocumentList companyId={company.id} types={["CREDIT_NOTE", "DEBIT_NOTE"]} basePath="/einvoicing/notes" searchParams={searchParams} />
    </main>
  );
}
