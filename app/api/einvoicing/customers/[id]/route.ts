import { NextRequest, NextResponse } from "next/server";
import { einvoicingAuth } from "@/lib/einvoicing/server";
import { saveCustomer } from "@/lib/einvoicing/masters";

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await einvoicingAuth();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const r = await saveCustomer(auth.companyId, params.id, ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>);
  return NextResponse.json(r, { status: r.status });
}
