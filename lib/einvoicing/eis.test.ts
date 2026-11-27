import { describe, expect, it } from "vitest";
import { submitToEis, validateForEis, type EisPayload } from "./eis";

const good = (): EisPayload => ({
  documentType: "INVOICE",
  documentNo: "SI-2026-000001",
  issueDate: "2026-11-27",
  seller: { tin: "123-456-789-00000", registeredName: "Seller Inc.", address: "Cabanatuan City", vatRegistered: true },
  buyer: { tin: "987-654-321-00000", name: "Buyer Corp.", address: "Manila" },
  reference: null,
  reason: null,
  currency: "PHP",
  items: [{ lineNo: 1, description: "Service", unit: "hr", quantity: 2, unitPrice: 560, discount: 0, vatType: "VATABLE", netAmount: 1000, vatAmount: 120 }],
  totals: { vatableSales: 1000, zeroRatedSales: 0, vatExemptSales: 0, vatAmount: 120, discount: 0, totalAmount: 1120 },
});

describe("EIS", () => {
  it("accepts a complete invoice", () => {
    expect(validateForEis(good())).toEqual([]);
  });
  it("rejects missing seller TIN, bad buyer TIN and unreferenced notes", () => {
    const p = { ...good(), documentType: "CREDIT_NOTE" as const, seller: { ...good().seller, tin: null }, buyer: { ...good().buyer, tin: "12" } };
    const e = validateForEis(p).join(" ");
    expect(e).toContain("Seller TIN");
    expect(e).toContain("Buyer TIN");
    expect(e).toContain("must reference");
  });
  it("rejects totals that don't add up and VAT from a non-VAT seller", () => {
    const p = { ...good(), seller: { ...good().seller, vatRegistered: false }, totals: { ...good().totals, totalAmount: 1000 } };
    const e = validateForEis(p).join(" ");
    expect(e).toContain("don't add up");
    expect(e).toContain("non-VAT");
  });
  it("TEST mode acknowledges a good invoice and fails a bad one", async () => {
    const ok = await submitToEis(good(), "TEST");
    expect(ok.status).toBe("ACKNOWLEDGED");
    expect(ok.ackNo).toMatch(/^ACK-TEST-20261127-/);
    const bad = await submitToEis({ ...good(), items: [] }, "TEST");
    expect(bad.status).toBe("FAILED");
  });
  it("LIVE mode refuses until connected", async () => {
    const r = await submitToEis(good(), "LIVE");
    expect(r.status).toBe("FAILED");
    expect(r.response).toMatchObject({ error: "EIS_NOT_CONFIGURED" });
  });
});
