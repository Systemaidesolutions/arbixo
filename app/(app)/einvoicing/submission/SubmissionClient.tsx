"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { EisBadge } from "../EisBadge";

type Row = { id: string; number: string; type: string; date: string; buyer: string; total: number; eisStatus: string; error: string | null };
const money = (v: number) => v.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function SubmissionClient({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const all = rows.length > 0 && sel.size === rows.length;

  async function submit(ids: string[]) {
    if (ids.length === 0) return;
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/einvoicing/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) return setMsg({ ok: false, text: out.error ?? "Couldn't submit." });
    setMsg({ ok: out.failed === 0, text: `${out.acknowledged} acknowledged, ${out.failed} not accepted.${out.failed ? " Open the failed ones to see why." : ""}` });
    setSel(new Set());
    router.refresh();
  }

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => submit([...sel])} disabled={busy || sel.size === 0} className="rounded bg-brand-navy px-3 py-1.5 text-sm text-white hover:bg-brand-navyLight disabled:opacity-50">
          {busy ? "Submitting…" : `Submit selected (${sel.size})`}
        </button>
        <button onClick={() => submit(rows.slice(0, 100).map((r) => r.id))} disabled={busy || rows.length === 0} className="rounded border border-brand-navy px-3 py-1.5 text-sm text-brand-navy hover:bg-blue-50 disabled:opacity-50">
          Submit all{rows.length > 100 ? " (first 100)" : ""}
        </button>
        {msg && <span className={`text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</span>}
      </div>
      <div className="mt-3 overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left text-xs text-neutral-600">
            <tr>
              <th className="w-8 px-3 py-2"><input type="checkbox" checked={all} onChange={(e) => setSel(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set())} aria-label="Select all" /></th>
              <th className="px-3 py-2 font-medium">No.</th><th className="px-3 py-2 font-medium">Type</th><th className="px-3 py-2 font-medium">Date</th>
              <th className="px-3 py-2 font-medium">Customer</th><th className="px-3 py-2 text-right font-medium">Total (₱)</th><th className="px-3 py-2 font-medium">BIR status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 align-top">
            {rows.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-neutral-400">All issued documents are acknowledged. Nothing to submit.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-3 py-2">
                  <input type="checkbox" checked={sel.has(r.id)} onChange={(e) => setSel((cur) => { const next = new Set(cur); if (e.target.checked) next.add(r.id); else next.delete(r.id); return next; })} aria-label={`Select ${r.number}`} />
                </td>
                <td className="px-3 py-2"><Link href={`/einvoicing/documents/${r.id}`} className="font-mono text-xs text-brand-blue hover:underline">{r.number}</Link></td>
                <td className="px-3 py-2 text-xs text-neutral-600">{r.type}</td>
                <td className="whitespace-nowrap px-3 py-2 text-neutral-700">{r.date}</td>
                <td className="px-3 py-2 text-neutral-800">{r.buyer}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-mono">{money(r.total)}</td>
                <td className="max-w-sm px-3 py-2"><EisBadge status={r.eisStatus} />{r.error && <div className="mt-0.5 text-[11px] text-red-600">{r.error}</div>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
