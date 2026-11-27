import { NextRequest, NextResponse } from "next/server";
import { einvoicingAuth, submitDocument } from "@/lib/einvoicing/server";

// Bulk submit from the BIR e-invoice submission page: { ids: string[] }.
export async function POST(request: NextRequest) {
  const auth = await einvoicingAuth();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const body = ((await request.json().catch(() => null)) ?? {}) as { ids?: unknown };
  const ids = Array.isArray(body.ids) ? [...new Set(body.ids.filter((v): v is string => typeof v === "string"))].slice(0, 100) : [];
  if (ids.length === 0) return NextResponse.json({ error: "Select at least one document." }, { status: 400 });
  const results = [];
  for (const id of ids) results.push({ id, ...(await submitDocument(auth.companyId, auth.userId, id)) });
  const ok = results.filter((r) => r.eisStatus === "ACKNOWLEDGED").length;
  return NextResponse.json({ results, acknowledged: ok, failed: results.length - ok });
}
