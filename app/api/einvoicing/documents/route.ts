import { NextRequest, NextResponse } from "next/server";
import { einvoicingAuth, parseDraft, saveDraft } from "@/lib/einvoicing/server";

// New draft sales invoice / credit note / debit note.
export async function POST(request: NextRequest) {
  const auth = await einvoicingAuth();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const d = parseDraft(((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>);
  if (typeof d === "string") return NextResponse.json({ error: d }, { status: 400 });
  const r = await saveDraft(auth.companyId, auth.userId, null, d);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ id: r.id }, { status: 201 });
}
