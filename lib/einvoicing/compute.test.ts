import { describe, expect, it } from "vitest";
import { computeLine, computeTotals, normalizeTin } from "./compute";

describe("e-invoice VAT", () => {
  it("splits a VAT-inclusive price into net and 12% VAT", () => {
    expect(computeLine({ quantity: 2, unitPrice: 560, vatType: "VATABLE" }, true)).toEqual({ gross: 1120, netAmount: 1000, vatAmount: 120 });
  });
  it("adds 12% VAT to a VAT-exclusive price", () => {
    expect(computeLine({ quantity: 1, unitPrice: 1000, vatType: "VATABLE" }, false)).toEqual({ gross: 1120, netAmount: 1000, vatAmount: 120 });
  });
  it("takes the discount off before VAT", () => {
    expect(computeLine({ quantity: 1, unitPrice: 1232, discount: 112, vatType: "VATABLE" }, true)).toEqual({ gross: 1120, netAmount: 1000, vatAmount: 120 });
  });
  it("totals vatable, zero-rated and exempt sales separately", () => {
    const t = computeTotals(
      [
        { quantity: 1, unitPrice: 1120, vatType: "VATABLE" },
        { quantity: 3, unitPrice: 100, vatType: "ZERO_RATED" },
        { quantity: 1, unitPrice: 250, vatType: "EXEMPT", discount: 50 },
      ],
      true
    );
    expect(t).toMatchObject({ vatableSales: 1000, zeroRatedSales: 300, vatExemptSales: 200, vatAmount: 120, discount: 50, totalAmount: 1620 });
  });
  it("formats TINs with a 5-digit branch code", () => {
    expect(normalizeTin("123456789")).toBe("123-456-789-00000");
    expect(normalizeTin("123-456-789-000")).toBe("123-456-789-00000");
    expect(normalizeTin("12345")).toBeNull();
  });
});
