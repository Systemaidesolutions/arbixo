"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { computeTotals, TYPE_LABEL, VAT_LABEL, VAT_TYPES, type EVatType } from "@/lib/einvoicing/compute";
import type { EditorData } from "./editorData";

type DocType = "INVOICE" | "CREDIT_NOTE" | "DEBIT_NOTE";
type Line = { productId: string; description: string; unit: string; quantity: string; unitPrice: string; discount: string; vatType: EVatType };
export type Initial = {
  id: string; type: DocType; date: string; dueDate: string; customerId: string; buyerName: string; buyerTin: string; buyerAddress: string; buyerEmail: string;
  refInvoiceId: string; reason: string; terms: string; remarks: string; locationId: string; lines: Line[];
};

const phToday = () => new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
const field = "mt-1 w-full rounded border border-neutral-300 px-2 py-1.5 text-sm";
const cell = "w-full rounded border border-neutral-300 px-1.5 py-1 text-sm";
const label = "block text-xs text-neutral-500";
const money = (v: number) => v.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function DocumentEditor({ data, initial, type: newType, refId }: { data: EditorData; initial: Initial | null; type: DocType; refId: string | null }) {
  const router = useRouter();
  const type = initial?.type ?? newType;
  const defaultVat: EVatType = data.nonVat ? "EXEMPT" : "VATABLE";
  const blankLine = (): Line => ({ productId: "", description: "", unit: "", quantity: "1", unitPrice: "", discount: "", vatType: defaultVat });
  const ref = refId ? data.invoices.find((i) => i.id === refId) : null;
  const [f, setF] = useState<Initial>(
    initial ?? {
      id: "", type, date: phToday(), dueDate: "", customerId: ref?.customerId ?? "", buyerName: ref?.buyerName ?? "", buyerTin: ref?.buyerTin ?? "",
      buyerAddress: ref?.buyerAddress ?? "", buyerEmail: ref?.buyerEmail ?? "", refInvoiceId: ref?.id ?? "", reason: "",
      terms: type === "INVOICE" ? data.defaultTerms : "", remarks: "", locationId: "", lines: [blankLine()],
    }
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const totals = useMemo(
    () => computeTotals(f.lines.map((l) => ({ quantity: Number(l.quantity) || 0, unitPrice: Number(l.unitPrice) || 0, discount: Number(l.discount) || 0, vatType: l.vatType })), data.pricesIncludeVat),
    [f.lines, data.pricesIncludeVat]
  );

  const setLine = (i: number, patch: Partial<Line>) => setF((cur) => ({ ...cur, lines: cur.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));
  function pickProduct(i: number, id: string) {
    const p = data.products.find((x) => x.id === id);
    if (!p) return setLine(i, { productId: "" });
    setLine(i, { productId: p.id, description: p.name, unit: p.unit, unitPrice: String(p.unitPrice), vatType: data.nonVat ? "EXEMPT" : (p.vatType as EVatType) });
  }
  function pickCustomer(id: string) {
    const c = data.customers.find((x) => x.id === id);
    setF((cur) => (c ? { ...cur, customerId: c.id, buyerName: c.name, buyerTin: c.tin, buyerAddress: c.address, buyerEmail: c.email, terms: cur.terms || c.terms } : { ...cur, customerId: "" }));
  }
  function pickRef(id: string) {
    const r = data.invoices.find((x) => x.id === id);
    setF((cur) => (r ? { ...cur, refInvoiceId: r.id, customerId: r.customerId ?? "", buyerName: r.buyerName, buyerTin: r.buyerTin, buyerAddress: r.buyerAddress, buyerEmail: r.buyerEmail } : { ...cur, refInvoiceId: "" }));
  }

  async function save(then?: "issue") {
    setBusy(then ?? "save");
    setErr(null);
    const body = { ...f, type, lines: f.lines.map((l) => ({ ...l, quantity: Number(l.quantity), unitPrice: Number(l.unitPrice), discount: Number(l.discount) || 0 })) };
    const res = await fetch(f.id ? `/api/einvoicing/documents/${f.id}` : "/api/einvoicing/documents", { method: f.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) { setBusy(null); return setErr(out.error ?? "Couldn't save."); }
    const id = out.id as string;
    if (then === "issue") {
      const r2 = await fetch(`/api/einvoicing/documents/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "issue" }) }).catch(() => null);
      const o2 = r2 ? await r2.json().catch(() => ({})) : {};
      if (!r2?.ok) { setBusy(null); setErr(o2.error ?? "Saved as a draft, but couldn't issue it."); router.replace(`/einvoicing/documents/${id}`); return; }
    }
    router.push(`/einvoicing/documents/${id}`);
    router.refresh();
  }

  const isNote = type !== "INVOICE";
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-medium text-neutral-900">{f.id ? `Edit draft ${TYPE_LABEL[type].toLowerCase()}` : `New ${TYPE_LABEL[type].toLowerCase()}`}</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Prices are {data.pricesIncludeVat ? "VAT-inclusive" : "VAT-exclusive"} (E-invoicing settings). The number is assigned when you issue it.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 rounded-lg border border-neutral-200 bg-white p-4 sm:grid-cols-4">
        {isNote && (
          <label className={`${label} sm:col-span-2`}>Invoice being adjusted
            <select value={f.refInvoiceId} onChange={(e) => pickRef(e.target.value)} className={field}>
              <option value="">Select an issued invoice…</option>
              {data.invoices.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
            </select>
          </label>
        )}
        {isNote && (
          <label className={`${label} sm:col-span-2`}>Reason
            <input value={f.reason} maxLength={300} placeholder={type === "CREDIT_NOTE" ? "e.g. Returned goods, price adjustment" : "e.g. Additional charges"} onChange={(e) => setF({ ...f, reason: e.target.value })} className={field} />
          </label>
        )}
        <label className={`${label} sm:col-span-2`}>Customer
          <select value={f.customerId} onChange={(e) => pickCustomer(e.target.value)} className={field}>
            <option value="">— Walk-in / type the buyer below —</option>
            {data.customers.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
        <label className={label}>Date<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className={field} /></label>
        {!isNote ? <label className={label}>Due date<input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} className={field} /></label> : <span />}
        <label className={`${label} sm:col-span-2`}>Buyer registered name<input value={f.buyerName} maxLength={200} onChange={(e) => setF({ ...f, buyerName: e.target.value })} className={field} /></label>
        <label className={label}>Buyer TIN<input value={f.buyerTin} maxLength={30} placeholder="000-000-000-00000" onChange={(e) => setF({ ...f, buyerTin: e.target.value })} className={`${field} font-mono`} /></label>
        <label className={label}>Buyer email<input value={f.buyerEmail} maxLength={120} onChange={(e) => setF({ ...f, buyerEmail: e.target.value })} className={field} /></label>
        <label className={`${label} sm:col-span-2`}>Buyer address<input value={f.buyerAddress} maxLength={300} onChange={(e) => setF({ ...f, buyerAddress: e.target.value })} className={field} /></label>
        {!isNote && <label className={label}>Terms<input value={f.terms} maxLength={60} placeholder="e.g. Net 30" onChange={(e) => setF({ ...f, terms: e.target.value })} className={field} /></label>}
        {data.branches.length > 1 && (
          <label className={label}>Branch
            <select value={f.locationId} onChange={(e) => setF({ ...f, locationId: e.target.value })} className={field}>
              <option value="">—</option>
              {data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
        )}
      </div>

      <div className="mt-4 overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-neutral-50 text-left text-xs text-neutral-600">
            <tr>
              <th className="w-8 px-2 py-2">#</th>
              <th className="w-48 px-2 py-2 font-medium">Product / service</th>
              <th className="px-2 py-2 font-medium">Description</th>
              <th className="w-16 px-2 py-2 font-medium">Unit</th>
              <th className="w-20 px-2 py-2 text-right font-medium">Qty</th>
              <th className="w-28 px-2 py-2 text-right font-medium">Unit price</th>
              <th className="w-24 px-2 py-2 text-right font-medium">Discount</th>
              <th className="w-32 px-2 py-2 font-medium">VAT</th>
              <th className="w-28 px-2 py-2 text-right font-medium">Amount</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 align-top">
            {f.lines.map((l, i) => (
              <tr key={i}>
                <td className="px-2 py-1.5 text-xs text-neutral-400">{i + 1}</td>
                <td className="px-2 py-1.5">
                  <select value={l.productId} onChange={(e) => pickProduct(i, e.target.value)} className={cell}>
                    <option value="">—</option>
                    {data.products.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </td>
                <td className="px-2 py-1.5"><input value={l.description} maxLength={500} onChange={(e) => setLine(i, { description: e.target.value })} className={cell} /></td>
                <td className="px-2 py-1.5"><input value={l.unit} maxLength={20} onChange={(e) => setLine(i, { unit: e.target.value })} className={cell} /></td>
                <td className="px-2 py-1.5"><input value={l.quantity} inputMode="decimal" onChange={(e) => setLine(i, { quantity: e.target.value })} className={`${cell} text-right font-mono`} /></td>
                <td className="px-2 py-1.5"><input value={l.unitPrice} inputMode="decimal" onChange={(e) => setLine(i, { unitPrice: e.target.value })} className={`${cell} text-right font-mono`} /></td>
                <td className="px-2 py-1.5"><input value={l.discount} inputMode="decimal" onChange={(e) => setLine(i, { discount: e.target.value })} className={`${cell} text-right font-mono`} /></td>
                <td className="px-2 py-1.5">
                  <select value={l.vatType} disabled={data.nonVat} onChange={(e) => setLine(i, { vatType: e.target.value as EVatType })} className={cell}>
                    {VAT_TYPES.map((v) => <option key={v} value={v}>{VAT_LABEL[v]}</option>)}
                  </select>
                </td>
                <td className="px-2 py-1.5 text-right font-mono">{money(totals.lines[i]?.gross ?? 0)}</td>
                <td className="px-1 py-1.5">
                  {f.lines.length > 1 && <button type="button" onClick={() => setF({ ...f, lines: f.lines.filter((_, j) => j !== i) })} className="rounded px-1.5 text-red-500 hover:bg-red-50" title="Remove line">×</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex flex-wrap items-start justify-between gap-4 border-t border-neutral-200 p-3">
          <button type="button" onClick={() => setF({ ...f, lines: [...f.lines, blankLine()] })} className="rounded border border-neutral-300 px-2.5 py-1 text-xs text-neutral-700 hover:bg-neutral-50">+ Add line</button>
          <dl className="grid min-w-[16rem] grid-cols-[1fr_auto] gap-x-6 gap-y-0.5 text-sm">
            <dt className="text-neutral-500">VATable sales</dt><dd className="text-right font-mono">{money(totals.vatableSales)}</dd>
            <dt className="text-neutral-500">Zero-rated sales</dt><dd className="text-right font-mono">{money(totals.zeroRatedSales)}</dd>
            <dt className="text-neutral-500">VAT-exempt sales</dt><dd className="text-right font-mono">{money(totals.vatExemptSales)}</dd>
            <dt className="text-neutral-500">VAT (12%)</dt><dd className="text-right font-mono">{money(totals.vatAmount)}</dd>
            {totals.discount > 0 && <><dt className="text-neutral-500">Discounts given</dt><dd className="text-right font-mono">{money(totals.discount)}</dd></>}
            <dt className="mt-1 border-t border-neutral-200 pt-1 font-semibold">Total amount due</dt><dd className="mt-1 border-t border-neutral-200 pt-1 text-right font-mono font-semibold">₱{money(totals.totalAmount)}</dd>
          </dl>
        </div>
      </div>

      <label className={`${label} mt-4`}>Remarks (optional)
        <textarea value={f.remarks} maxLength={500} rows={2} onChange={(e) => setF({ ...f, remarks: e.target.value })} className={field} />
      </label>

      {err && <p className="mt-3 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => save()} disabled={!!busy} className="rounded border border-brand-navy px-4 py-1.5 text-sm text-brand-navy hover:bg-blue-50 disabled:opacity-50">{busy === "save" ? "Saving…" : "Save draft"}</button>
        <button onClick={() => save("issue")} disabled={!!busy} className="rounded bg-brand-navy px-4 py-1.5 text-sm text-white hover:bg-brand-navyLight disabled:opacity-50">{busy === "issue" ? "Issuing…" : `Save & issue ${TYPE_LABEL[type].toLowerCase()}`}</button>
        <button onClick={() => router.back()} className="rounded px-3 py-1.5 text-sm text-neutral-600 hover:bg-neutral-100">Back</button>
      </div>
    </div>
  );
}
