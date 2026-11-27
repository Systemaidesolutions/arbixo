"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { VAT_LABEL, VAT_TYPES, type EVatType } from "@/lib/einvoicing/compute";

type Row = { id: string; code: string; name: string; description: string; unit: string; unitPrice: string; vatType: string; isService: boolean; isActive: boolean };
type Form = Omit<Row, "id"> & { id: string | null };

const field = "mt-1 w-full rounded border border-neutral-300 px-2 py-1.5 text-sm";
const label = "block text-xs text-neutral-500";
const money = (v: number) => v.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export function ProductsClient({ canEdit, nonVat, rows }: { canEdit: boolean; nonVat: boolean; rows: Row[] }) {
  const router = useRouter();
  const blank = (): Form => ({ id: null, code: "", name: "", description: "", unit: "", unitPrice: "", vatType: nonVat ? "EXEMPT" : "VATABLE", isService: false, isActive: true });
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [q, setQ] = useState("");

  async function save() {
    if (!form) return;
    setBusy(true);
    setMsg(null);
    const res = await fetch(form.id ? `/api/einvoicing/products/${form.id}` : "/api/einvoicing/products", { method: form.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, unitPrice: Number(form.unitPrice) }) }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) return setMsg({ ok: false, text: out.error ?? "Couldn't save." });
    setMsg({ ok: true, text: `Saved ${form.code}.` });
    setForm(null);
    router.refresh();
  }

  const shown = rows.filter((r) => !q || `${r.code} ${r.name}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search code or name" className="w-64 rounded border border-neutral-300 px-2 py-1.5 text-sm" />
        {canEdit && !form && <button onClick={() => { setForm(blank()); setMsg(null); }} className="ml-auto rounded bg-brand-navy px-3 py-1.5 text-sm text-white hover:bg-brand-navyLight">+ Add product or service</button>}
      </div>
      {msg && <p className={`mt-2 text-xs ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</p>}

      {form && (
        <div className="mt-4 rounded-lg border border-brand-blue/30 bg-blue-50/40 p-4">
          <div className="grid gap-3 sm:grid-cols-6">
            <label className={label}>Code<input value={form.code} maxLength={30} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className={`${field} font-mono`} /></label>
            <label className={`${label} sm:col-span-3`}>Name<input value={form.name} maxLength={200} onChange={(e) => setForm({ ...form, name: e.target.value })} className={field} /></label>
            <label className={label}>Unit<input value={form.unit} maxLength={20} placeholder="pcs, hr, lot" onChange={(e) => setForm({ ...form, unit: e.target.value })} className={field} /></label>
            <label className={label}>Unit price<input value={form.unitPrice} inputMode="decimal" onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} className={`${field} text-right font-mono`} /></label>
            <label className={`${label} sm:col-span-4`}>Description (optional)<input value={form.description} maxLength={500} onChange={(e) => setForm({ ...form, description: e.target.value })} className={field} /></label>
            <label className={`${label} sm:col-span-2`}>VAT
              <select value={form.vatType} disabled={nonVat} onChange={(e) => setForm({ ...form, vatType: e.target.value })} className={field}>
                {VAT_TYPES.map((v) => <option key={v} value={v}>{VAT_LABEL[v]}</option>)}
              </select>
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-sm text-neutral-700">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.isService} onChange={(e) => setForm({ ...form, isService: e.target.checked })} /> Service</label>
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
            <tr><th className="px-3 py-2 font-medium">Code</th><th className="px-3 py-2 font-medium">Name</th><th className="px-3 py-2 font-medium">Unit</th><th className="px-3 py-2 text-right font-medium">Price (₱)</th><th className="px-3 py-2 font-medium">VAT</th><th className="px-3 py-2" /></tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {shown.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-neutral-400">No products or services yet.</td></tr>}
            {shown.map((r) => (
              <tr key={r.id} className={r.isActive ? "" : "opacity-50"}>
                <td className="px-3 py-2 font-mono text-xs">{r.code}</td>
                <td className="px-3 py-2"><div className="text-neutral-800">{r.name}</div><div className="text-[11px] text-neutral-500">{r.isService ? "Service" : "Product"}{r.isActive ? "" : " · inactive"}{r.description ? ` · ${r.description}` : ""}</div></td>
                <td className="px-3 py-2 text-xs">{r.unit}</td>
                <td className="px-3 py-2 text-right font-mono">{money(Number(r.unitPrice))}</td>
                <td className="px-3 py-2 text-xs">{VAT_LABEL[r.vatType as EVatType] ?? r.vatType}</td>
                <td className="px-3 py-2 text-right">{canEdit && <button onClick={() => { setForm({ ...r }); setMsg(null); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="rounded border border-blue-300 px-2 py-1 text-xs text-blue-700 hover:bg-blue-50">Edit</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
