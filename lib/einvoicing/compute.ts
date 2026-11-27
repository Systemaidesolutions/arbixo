// E-invoice line and total computation (pure; used by the editor preview, the
// server when saving, and tests). Philippine VAT: 12% on vatable sales; zero-
// rated and VAT-exempt sales carry no VAT. Prices may be entered VAT-inclusive
// (the usual PH practice) or VAT-exclusive (EInvoiceSetup.pricesIncludeVat).

export const VAT_RATE = 0.12;
export type EVatType = "VATABLE" | "ZERO_RATED" | "EXEMPT";
export const VAT_TYPES: EVatType[] = ["VATABLE", "ZERO_RATED", "EXEMPT"];
export const VAT_LABEL: Record<EVatType, string> = { VATABLE: "VATable (12%)", ZERO_RATED: "Zero-rated", EXEMPT: "VAT-exempt" };
export const isVatType = (v: unknown): v is EVatType => VAT_TYPES.includes(v as EVatType);

export type LineInput = { quantity: number; unitPrice: number; discount?: number; vatType: EVatType };
export type LineAmounts = { gross: number; netAmount: number; vatAmount: number };
export type Totals = {
  vatableSales: number; zeroRatedSales: number; vatExemptSales: number; vatAmount: number; discount: number; totalAmount: number;
};

export const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/** One line: quantity × price less discount, split into net and VAT. */
export function computeLine(l: LineInput, pricesIncludeVat: boolean): LineAmounts {
  const gross = r2(Math.max(0, (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0) - Math.max(0, Number(l.discount) || 0)));
  if (l.vatType !== "VATABLE") return { gross, netAmount: gross, vatAmount: 0 };
  if (pricesIncludeVat) {
    const netAmount = r2(gross / (1 + VAT_RATE));
    return { gross, netAmount, vatAmount: r2(gross - netAmount) };
  }
  const vatAmount = r2(gross * VAT_RATE);
  return { gross: r2(gross + vatAmount), netAmount: gross, vatAmount };
}

export function computeTotals(lines: LineInput[], pricesIncludeVat: boolean): Totals & { lines: LineAmounts[] } {
  const out = lines.map((l) => computeLine(l, pricesIncludeVat));
  const t: Totals = { vatableSales: 0, zeroRatedSales: 0, vatExemptSales: 0, vatAmount: 0, discount: 0, totalAmount: 0 };
  lines.forEach((l, i) => {
    const a = out[i];
    if (l.vatType === "VATABLE") t.vatableSales += a.netAmount;
    else if (l.vatType === "ZERO_RATED") t.zeroRatedSales += a.netAmount;
    else t.vatExemptSales += a.netAmount;
    t.vatAmount += a.vatAmount;
    t.discount += Math.max(0, Number(l.discount) || 0);
  });
  for (const k of Object.keys(t) as (keyof Totals)[]) t[k] = r2(t[k]);
  t.totalAmount = r2(t.vatableSales + t.zeroRatedSales + t.vatExemptSales + t.vatAmount);
  return { ...t, lines: out };
}

/** BIR TIN: 9 digits plus a 3–5 digit branch code, e.g. 123-456-789-00000. */
export function normalizeTin(v: string | null | undefined): string | null {
  const d = String(v ?? "").replace(/\D/g, "");
  if (!d) return null;
  if (d.length < 9 || d.length > 14) return null;
  const branch = d.slice(9).padEnd(5, "0").slice(0, 5);
  return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6, 9)}-${branch}`;
}

export const TYPE_LABEL = { INVOICE: "Sales invoice", CREDIT_NOTE: "Credit note", DEBIT_NOTE: "Debit note" } as const;
