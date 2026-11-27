import { SimpleMarkdown, markdownSections } from "@/components/SimpleMarkdown";
import { EINVOICING_MANUAL_MD } from "@/lib/einvoicing/manual";

export const metadata = { title: "E-Invoicing user manual" };

// In-app user manual for ARbixo E-Invoicing (sidebar › Setup › User manual).
export default function EInvoicingManualPage() {
  const sections = markdownSections(EINVOICING_MANUAL_MD);
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
      <h1 className="text-xl font-medium text-neutral-900">ARbixo E-Invoicing user manual</h1>
      <p className="mt-1 text-sm text-neutral-500">How to set up e-invoicing, issue invoices and notes, submit to the BIR and run reports.</p>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[220px_1fr]">
        <nav className="lg:sticky lg:top-4 lg:self-start">
          <div className="rounded-lg border border-neutral-200 bg-white/70 p-3">
            <div className="text-[11px] uppercase tracking-wide text-neutral-500">Contents</div>
            <ul className="mt-2 space-y-1 text-sm">
              {sections.map((s) => (
                <li key={s.id}><a href={`#${s.id}`} className="text-brand-blue hover:underline">{s.title}</a></li>
              ))}
            </ul>
          </div>
        </nav>
        <article className="min-w-0 rounded-lg border border-neutral-200 bg-white/70 p-5 sm:p-6">
          <SimpleMarkdown source={EINVOICING_MANUAL_MD} />
        </article>
      </div>
    </main>
  );
}
