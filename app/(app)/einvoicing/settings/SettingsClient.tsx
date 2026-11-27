"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type S = {
  invoicePrefix: string; creditNotePrefix: string; debitNotePrefix: string; nextInvoiceNo: number; nextCreditNoteNo: number; nextDebitNoteNo: number;
  pricesIncludeVat: boolean; defaultTerms: string; footerNote: string; eisMode: "TEST" | "LIVE"; eisAccreditationNo: string; eisClientId: string; autoSubmit: boolean;
};
const field = "mt-1 w-full rounded border border-neutral-300 px-2 py-1.5 text-sm disabled:bg-neutral-100";
const label = "block text-xs text-neutral-500";
const sample = (p: string, nxt: number) => `${p || "?"}-${new Date().getFullYear()}-${String(nxt || 1).padStart(6, "0")}`;

export function SettingsClient({ canEdit, seller, initial }: { canEdit: boolean; seller: { name: string; tin: string; vat: boolean }; initial: S }) {
  const router = useRouter();
  const [s, setS] = useState<S>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof S>(k: K, v: S[K]) => setS((c) => ({ ...c, [k]: v }));

  async function save() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/einvoicing/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s) }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) return setMsg({ ok: false, text: out.error ?? "Couldn't save." });
    setMsg({ ok: true, text: "Settings saved." });
    router.refresh();
  }

  const series: [string, keyof S, keyof S][] = [["Sales invoices", "invoicePrefix", "nextInvoiceNo"], ["Credit notes", "creditNotePrefix", "nextCreditNoteNo"], ["Debit notes", "debitNotePrefix", "nextDebitNoteNo"]];
  return (
    <div className="mt-5 space-y-4">
      <section className="rounded-lg border border-neutral-200 bg-white p-4 text-sm">
        <h2 className="font-medium text-neutral-800">Seller</h2>
        <p className="mt-1 text-neutral-600">{seller.name} · TIN {seller.tin || "—"} · {seller.vat ? "VAT-registered" : "Non-VAT (lines are VAT-exempt)"}. From <a href="/company/setup" className="text-brand-blue hover:underline">Company details</a>.</p>
      </section>

      <section className="rounded-lg border border-neutral-200 bg-white p-4">
        <h2 className="text-sm font-medium text-neutral-800">Number series</h2>
        <p className="text-xs text-neutral-500">Numbers are assigned when a document is issued, in order, with no gaps from drafts.</p>
        <div className="mt-3 space-y-2">
          {series.map(([t, pk, nk]) => (
            <div key={t} className="grid grid-cols-[8rem_6rem_7rem_1fr] items-end gap-3">
              <span className="pb-2 text-sm text-neutral-700">{t}</span>
              <label className={label}>Prefix<input value={s[pk] as string} maxLength={6} disabled={!canEdit} onChange={(e) => set(pk, e.target.value.toUpperCase() as never)} className={`${field} font-mono`} /></label>
              <label className={label}>Next no.<input value={String(s[nk])} inputMode="numeric" disabled={!canEdit} onChange={(e) => set(nk, (Number(e.target.value) || 0) as never)} className={`${field} font-mono`} /></label>
              <span className="pb-2 font-mono text-xs text-neutral-500">Next: {sample(s[pk] as string, s[nk] as number)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-neutral-200 bg-white p-4">
        <h2 className="text-sm font-medium text-neutral-800">Invoice defaults</h2>
        <label className="mt-2 flex items-start gap-2 text-sm text-neutral-700">
          <input type="checkbox" className="mt-1" disabled={!canEdit} checked={s.pricesIncludeVat} onChange={(e) => set("pricesIncludeVat", e.target.checked)} />
          <span>Unit prices include VAT <span className="block text-xs text-neutral-500">On: ₱112 entered = ₱100 net + ₱12 VAT. Off: 12% VAT is added on top. Applies to new and draft documents.</span></span>
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label className={label}>Default terms<input value={s.defaultTerms} maxLength={60} disabled={!canEdit} placeholder="e.g. Net 30" onChange={(e) => set("defaultTerms", e.target.value)} className={field} /></label>
          <label className={`${label} sm:col-span-2`}>Footer note on printed invoices<input value={s.footerNote} maxLength={300} disabled={!canEdit} placeholder="e.g. Thank you for your business!" onChange={(e) => set("footerNote", e.target.value)} className={field} /></label>
        </div>
      </section>

      <section className="rounded-lg border border-neutral-200 bg-white p-4">
        <h2 className="text-sm font-medium text-neutral-800">BIR EIS connection</h2>
        <div className="mt-2 space-y-2 text-sm text-neutral-700">
          <label className="flex items-start gap-2">
            <input type="radio" name="mode" className="mt-1" disabled={!canEdit} checked={s.eisMode === "TEST"} onChange={() => set("eisMode", "TEST")} />
            <span><b>TEST</b> <span className="block text-xs text-neutral-500">Built-in simulator: checks each e-invoice the way the EIS does and returns a test acknowledgement. Nothing is sent to the BIR.</span></span>
          </label>
          <label className="flex items-start gap-2">
            <input type="radio" name="mode" className="mt-1" disabled={!canEdit} checked={s.eisMode === "LIVE"} onChange={() => set("eisMode", "LIVE")} />
            <span><b>LIVE</b> <span className="block text-xs text-neutral-500">Sends to the BIR EIS. Needs the company&apos;s EIS accreditation and API credentials from the BIR; until ARbixo is connected with them, submissions in LIVE mode are refused (not faked).</span></span>
          </label>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className={label}>EIS accreditation / certification no.<input value={s.eisAccreditationNo} maxLength={60} disabled={!canEdit} onChange={(e) => set("eisAccreditationNo", e.target.value)} className={field} /></label>
          <label className={label}>EIS client ID<input value={s.eisClientId} maxLength={120} disabled={!canEdit} onChange={(e) => set("eisClientId", e.target.value)} className={field} /></label>
        </div>
        <label className="mt-3 flex items-start gap-2 text-sm text-neutral-700">
          <input type="checkbox" className="mt-1" disabled={!canEdit} checked={s.autoSubmit} onChange={(e) => set("autoSubmit", e.target.checked)} />
          <span>Submit to the BIR automatically when a document is issued <span className="block text-xs text-neutral-500">Off: submit from the document or from BIR e-invoice submission.</span></span>
        </label>
      </section>

      {canEdit ? (
        <div className="flex items-center gap-3">
          <button onClick={save} disabled={busy} className="rounded bg-brand-navy px-4 py-1.5 text-sm text-white hover:bg-brand-navyLight disabled:opacity-50">{busy ? "Saving…" : "Save settings"}</button>
          {msg && <span className={`text-xs ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</span>}
        </div>
      ) : <p className="text-xs text-neutral-500">Only users who can post can change these settings.</p>}
    </div>
  );
}
