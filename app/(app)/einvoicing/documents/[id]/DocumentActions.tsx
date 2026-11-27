"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";

const btn = "rounded px-3 py-1.5 text-sm disabled:opacity-50";

export function DocumentActions({ id, number, status, eisStatus, type, draftOnly = false }: {
  id: string; number: string; status: string; eisStatus: string; type: string; draftOnly?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function act(action: "submit" | "cancel") {
    let reason: string | null = null;
    if (action === "cancel") {
      if (status === "DRAFT") {
        if (!confirm("Delete this draft?")) return;
      } else {
        reason = prompt(`Cancel ${number}? It stays on file as cancelled. Reason:`);
        if (!reason) return;
      }
    }
    setBusy(action);
    setMsg(null);
    const res = await fetch(`/api/einvoicing/documents/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, reason }) }).catch(() => null);
    const out = res ? await res.json().catch(() => ({})) : {};
    setBusy(null);
    if (!res?.ok) return setMsg({ ok: false, text: out.error ?? "Something went wrong." });
    if (out.deleted) return router.push(type === "INVOICE" ? "/einvoicing/invoices" : "/einvoicing/notes");
    if (action === "submit") setMsg({ ok: out.eisStatus === "ACKNOWLEDGED", text: out.eisStatus === "ACKNOWLEDGED" ? `Acknowledged: ${out.ackNo}` : `Not accepted: ${out.message}` });
    router.refresh();
  }

  if (draftOnly) {
    return <button onClick={() => act("cancel")} disabled={!!busy} className={`${btn} text-red-600 hover:bg-red-50`}>Delete draft</button>;
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap justify-end gap-2">
        {status === "ISSUED" && eisStatus !== "ACKNOWLEDGED" && (
          <button onClick={() => act("submit")} disabled={!!busy} className={`${btn} bg-brand-navy text-white hover:bg-brand-navyLight`}>
            {busy === "submit" ? "Submitting…" : eisStatus === "FAILED" ? "Resubmit to BIR" : "Submit to BIR"}
          </button>
        )}
        <a href={`/einvoicing/documents/${id}/print`} target="_blank" rel="noreferrer" className={`${btn} border border-neutral-300 text-neutral-700 hover:bg-neutral-50`}>Print / PDF</a>
        {status === "ISSUED" && type === "INVOICE" && (
          <>
            <Link href={`/einvoicing/documents/new?type=CREDIT_NOTE&ref=${id}`} className={`${btn} border border-neutral-300 text-neutral-700 hover:bg-neutral-50`}>Credit note</Link>
            <Link href={`/einvoicing/documents/new?type=DEBIT_NOTE&ref=${id}`} className={`${btn} border border-neutral-300 text-neutral-700 hover:bg-neutral-50`}>Debit note</Link>
          </>
        )}
        {status === "ISSUED" && eisStatus !== "ACKNOWLEDGED" && (
          <button onClick={() => act("cancel")} disabled={!!busy} className={`${btn} text-red-600 hover:bg-red-50`}>Cancel</button>
        )}
      </div>
      {msg && <span className={`text-xs ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</span>}
    </div>
  );
}
