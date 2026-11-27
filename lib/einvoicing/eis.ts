// BIR Electronic Invoicing System (EIS) connector.
//
// TEST mode (default) runs a built-in simulator: it validates the e-invoice the
// way the EIS would and returns a test acknowledgement number, so the whole
// flow (issue → submit → acknowledged / failed → resubmit) can be tried
// without sending anything to the BIR. LIVE mode needs the company's EIS
// accreditation and API credentials (signed and encrypted payloads); until
// those are set up it refuses to send rather than pretend.
import { randomBytes } from "node:crypto";
import { normalizeTin, r2 } from "./compute";

export type EisPayload = {
  documentType: "INVOICE" | "CREDIT_NOTE" | "DEBIT_NOTE";
  documentNo: string;
  issueDate: string; // YYYY-MM-DD
  seller: { tin: string | null; registeredName: string; address: string; vatRegistered: boolean };
  buyer: { tin: string | null; name: string; address: string | null };
  reference: { documentNo: string; issueDate: string } | null; // invoice a note adjusts
  reason: string | null;
  currency: "PHP";
  items: { lineNo: number; description: string; unit: string | null; quantity: number; unitPrice: number; discount: number; vatType: string; netAmount: number; vatAmount: number }[];
  totals: { vatableSales: number; zeroRatedSales: number; vatExemptSales: number; vatAmount: number; discount: number; totalAmount: number };
};

export type EisResult = { status: "ACKNOWLEDGED" | "FAILED"; submissionId: string | null; ackNo: string | null; message: string; response: Record<string, unknown> };

/** What the EIS would reject. Empty = OK to send. */
export function validateForEis(p: EisPayload): string[] {
  const errors: string[] = [];
  if (!normalizeTin(p.seller.tin)) errors.push("Seller TIN is missing or invalid (Company details).");
  if (!p.seller.registeredName.trim()) errors.push("Seller registered name is missing (Company details).");
  if (!p.seller.address.trim()) errors.push("Seller business address is missing (Company details).");
  if (!p.buyer.name.trim()) errors.push("Buyer name is missing.");
  if (p.buyer.tin && !normalizeTin(p.buyer.tin)) errors.push("Buyer TIN is not a valid TIN.");
  if (p.items.length === 0) errors.push("The document has no line items.");
  if (p.items.some((i) => !i.description.trim())) errors.push("Every line needs a description.");
  if (p.items.some((i) => i.quantity <= 0)) errors.push("Every line needs a quantity above zero.");
  if (p.documentType !== "INVOICE" && !p.reference) errors.push("A credit or debit note must reference the original invoice.");
  if (!p.seller.vatRegistered && p.totals.vatAmount > 0) errors.push("A non-VAT seller can't charge VAT. Set the lines to VAT-exempt.");
  const sum = r2(p.items.reduce((s, i) => s + i.netAmount + i.vatAmount, 0));
  if (Math.abs(sum - p.totals.totalAmount) > 0.01) errors.push(`Line amounts (${sum.toFixed(2)}) don't add up to the total (${p.totals.totalAmount.toFixed(2)}).`);
  if (p.totals.totalAmount <= 0) errors.push("The total amount must be above zero.");
  return errors;
}

const code = (n: number) => randomBytes(n).toString("hex").toUpperCase();

export async function submitToEis(p: EisPayload, mode: string): Promise<EisResult> {
  const errors = validateForEis(p);
  if (mode === "LIVE") {
    return {
      status: "FAILED", submissionId: null, ackNo: null,
      message: "LIVE submission to the BIR EIS isn't connected yet: it needs the company's EIS accreditation and API credentials. Switch to TEST mode in E-invoicing settings to keep testing.",
      response: { error: "EIS_NOT_CONFIGURED" },
    };
  }
  // TEST: the simulator.
  const submissionId = `TEST-${code(6)}`;
  if (errors.length) {
    return { status: "FAILED", submissionId, ackNo: null, message: errors.join(" "), response: { simulated: true, accepted: false, errors } };
  }
  const ackNo = `ACK-TEST-${p.issueDate.replace(/-/g, "")}-${code(4)}`;
  return {
    status: "ACKNOWLEDGED", submissionId, ackNo, message: "Acknowledged by the TEST simulator (not sent to the BIR).",
    response: { simulated: true, accepted: true, submissionId, acknowledgementNo: ackNo, receivedAt: new Date().toISOString() },
  };
}
