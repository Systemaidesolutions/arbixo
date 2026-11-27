import { NextRequest, NextResponse } from "next/server";
import { cancelDocument, einvoicingAuth, issueDocument, parseDraft, saveDraft, submitDocument } from "@/lib/einvoicing/server";

// Update a draft.
export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  const auth = await einvoicingAuth();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const d = parseDraft(((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>);
  if (typeof d === "string") return NextResponse.json({ error: d }, { status: 400 });
  const r = await saveDraft(auth.companyId, auth.userId, params.id, d);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ id: r.id });
}

// { action: "issue" | "submit" | "cancel", reason? }
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const body = ((await request.json().catch(() => null)) ?? {}) as { action?: string; reason?: string };
  const auth = await einvoicingAuth(body.action === "cancel" ? "canCancel" : "canPost");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const r =
    body.action === "issue" ? await issueDocument(auth.companyId, auth.userId, params.id)
    : body.action === "submit" ? await submitDocument(auth.companyId, auth.userId, params.id)
    : body.action === "cancel" ? await cancelDocument(auth.companyId, params.id, body.reason)
    : { status: 400, error: "Unknown action." };
  return NextResponse.json(r, { status: r.status });
}
