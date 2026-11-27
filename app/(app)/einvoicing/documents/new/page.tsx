import { getCurrentCompany } from "@/lib/currentUser";
import { editorData } from "../editorData";
import { DocumentEditor } from "../DocumentEditor";

export const dynamic = "force-dynamic";

export default async function NewDocumentPage({ searchParams }: { searchParams: { type?: string; ref?: string } }) {
  const company = await getCurrentCompany();
  if (!company) return <main className="mx-auto max-w-6xl px-4 py-8"><p className="text-neutral-600">Complete company setup first.</p></main>;
  const type = searchParams.type === "CREDIT_NOTE" || searchParams.type === "DEBIT_NOTE" ? searchParams.type : "INVOICE";
  const data = await editorData(company.id);
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
      <DocumentEditor data={data} initial={null} type={type} refId={searchParams.ref ?? null} />
    </main>
  );
}
