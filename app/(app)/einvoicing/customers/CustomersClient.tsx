"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Row = {
  id: string; code: string; name: string; kind: "COMPANY" | "INDIVIDUAL"; tin: string; address: string; city: string; province: string; zipCode: string;
  email: string; phone: string; paymentTerms: string; vatRegistered: boolean; government: boolean; isActive: boolean; invoices: number; sales: number;
};
type Form = Omit<Row, "id" | "code" | "invoices" | "sales"> & { id: string | null };

const field = "mt-1 w-full rounded border border-neutral-300 px-2 py-1.5 text-sm";
const label = "block text-xs text-neutral-500";
const money = (v: number) => v.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const blank = (): Form => ({ id: null, name: "", kind: "COMPANY", tin: "", address: "", city: "", province: "", zipCode: "", email: "", phone: "", paymentTerms: "", vatRegistered: true, government: false, isActive: true });

export function CustomersClient({ canEdit, rows }: { canEdit: boolean; rows: Row[] }) {
  const router = useRouter();
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [q, setQ] = useState("");

  async function save() {
    if (!form) return;
    setBusy(true);
    setMsg(null);
    const res = await fetch(form.id ? `/api/einvoicing/customers/${form.id}` : "/api/einvoicing/customers", { method: form.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) return setMsg({ ok: false, text: out.error ?? "Couldn't save." });
    setMsg({ ok: true, text: `Saved ${form.name}.` });
    setForm(null);
    router.refresh();
  }

  const shown = rows.filter((r) => !q || `${r.name} ${r.code} ${r.tin}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, code or TIN" className="w-64 rounded border border-neutral-300 px-2 py-1.5 text-sm" />
        {canEdit && !form && <button onClick={() => { setForm(blank()); setMsg(null); }} className="ml-auto rounded bg-brand-navy px-3 py-1.5 text-sm text-white hover:bg-brand-navyLight">+ Add customer</button>}
      </div>
      {msg && <p className={`mt-2 text-xs ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</p>}

      {form && (
        <div className="mt-4 rounded-lg border border-brand-blue/30 bg-blue-50/40 p-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <label className={`${label} sm:col-span-2`}>Registered name<input value={form.name} maxLength={200} onChange={(e) => setForm({ ...form, name: e.target.value })} className={field} /></label>
            <label className={label}>Type
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Form["kind"] })} className={field}><option value="COMPANY">Company</option><option value="INDIVIDUAL">Individual</option></select>
            </label>
            <label className={label}>TIN<input value={form.tin} maxLength={30} placeholder="000-000-000-00000" onChange={(e) => setForm({ ...form, tin: e.target.value })} className={`${field} font-mono`} /></label>
            <label className={`${label} sm:col-span-2`}>Address<input value={form.address} maxLength={300} onChange={(e) => setForm({ ...form, address: e.target.value })} className={field} /></label>
            <label className={label}>City / municipality<input value={form.city} maxLength={80} onChange={(e) => setForm({ ...form, city: e.target.value })} className={field} /></label>
            <label className={label}>Province<input value={form.province} maxLength={80} onChange={(e) => setForm({ ...form, province: e.target.value })} className={field} /></label>
            <label className={label}>ZIP<input value={form.zipCode} maxLength={10} onChange={(e) => setForm({ ...form, zipCode: e.target.value })} className={field} /></label>
            <label className={label}>Email<input value={form.email} maxLength={120} onChange={(e) => setForm({ ...form, email: e.target.value })} className={field} /></label>
            <label className={label}>Phone<input value={form.phone} maxLength={40} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={field} /></label>
            <label className={label}>Payment terms<input value={form.paymentTerms} maxLength={60} placeholder="e.g. Net 30" onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })} className={field} /></label>
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-sm text-neutral-700">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.vatRegistered} onChange={(e) => setForm({ ...form, vatRegistered: e.target.checked })} /> VAT-registered</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.government} onChange={(e) => setForm({ ...form, government: e.target.checked })} /> Government agency</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
          </div>
          <div className="mt-3 flex gap-2">
            <button onClick={save} disabled={busy} className="rounded bg-brand-navy px-3 py-1.5 text-sm text-white hover:bg-brand-navyLight disabled:opacity-50">{busy ? "Saving…" : "Save"}</button>
            <button onClick={() => setForm(null)} className="rounded border border-neutral-300 px-3 py-1.5 text-sm text-neutral-600 hover:bg-neutral-50">Cancel</button>
          </div>
        </div>
      )}

      <div className="mt-3 overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs text-neutral-600">
            <tr><th className="px-3 py-2 font-medium">Customer</th><th className="px-3 py-2 font-medium">TIN</th><th className="px-3 py-2 font-medium">Address</th><th className="px-3 py-2 text-right font-medium">Invoices</th><th className="px-3 py-2 text-right font-medium">Invoiced (₱)</th><th className="px-3 py-2" /></tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {shown.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-neutral-400">No customers yet.</td></tr>}
            {shown.map((r) => (
              <tr key={r.id} className={r.isActive ? "" : "opacity-50"}>
                <td className="px-3 py-2"><div className="text-neutral-800">{r.name}</div><div className="text-[11px] text-neutral-500">{r.code}{r.vatRegistered ? " · VAT" : " · non-VAT"}{r.government ? " · Government" : ""}{r.isActive ? "" : " · inactive"}</div></td>
                <td className="px-3 py-2 font-mono text-xs">{r.tin || <span className="text-amber-600">missing</span>}</td>
                <td className="px-3 py-2 text-xs text-neutral-600">{[r.address, r.city, r.province].filter(Boolean).join(", ")}</td>
                <td className="px-3 py-2 text-right">{r.invoices}</td>
                <td className="px-3 py-2 text-right font-mono">{money(r.sales)}</td>
                <td className="px-3 py-2 text-right">{canEdit && <button onClick={() => { const { code: _c, invoices: _i, sales: _s, ...rest } = r; void _c; void _i; void _s; setForm(rest); setMsg(null); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="rounded border border-blue-300 px-2 py-1 text-xs text-blue-700 hover:bg-blue-50">Edit</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
