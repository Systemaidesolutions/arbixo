import type { CompanyType, PeriodType, RegistrationType, TaxClassification } from "@prisma/client";
import { tinError } from "@/lib/tin";
import { firstSpecialCharError } from "@/lib/textValidation";

export const TAX_CLASSIFICATION_LABELS: Record<TaxClassification, string> = {
  INDIVIDUAL: "Individual (Single Proprietorship)",
  NON_INDIVIDUAL: "Non-Individual (Partnership, Corporation, etc.)",
};

export const REGISTRATION_TYPE_LABELS: Record<RegistrationType, string> = {
  VAT: "VAT Registered",
  NON_VAT: "Non-VAT Registered",
};

// Drives which default chart of accounts is seeded on company creation
// (lib/seedChart.ts) — COOPERATIVE gets the CDA MC 2022-24 chart.
export const COMPANY_TYPE_LABELS: Record<CompanyType, string> = {
  SOLE_PROPRIETORSHIP: "Sole Proprietorship",
  PARTNERSHIP: "Partnership",
  CORPORATION: "Corporation",
  ONE_PERSON_CORPORATION: "One Person Corporation (OPC)",
  COOPERATIVE: "Cooperative",
};

export const PERIOD_TYPE_LABELS: Record<PeriodType, string> = {
  CALENDAR: "Calendar",
  FISCAL: "Fiscal",
};

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export type CompanyFormPayload = {
  tin: string;
  taxClassification: TaxClassification;
  registeredName?: string | null;
  taxpayerLastName?: string | null;
  taxpayerFirstName?: string | null;
  taxpayerMiddleName?: string | null;
  tradeName: string;
  businessAddress: string;
  barangay?: string | null;
  district?: string | null;
  city?: string | null;
  province?: string | null;
  zipCode: string;
  rdoCode: string;
  periodType: PeriodType;
  fiscalMonthEnd?: number | null;
  businessType?: string | null;
  companyType?: CompanyType | null;
  registrationType: RegistrationType;
  lineOfBusiness?: string | null;
  telNo?: string | null;
  faxNo?: string | null;
  website?: string | null;
  email?: string | null;
  authorizedRep?: string | null;
  authorizedRepPosition?: string | null;
};

// Mirrors the manual's field-level requirements from section 1.1:
// Reg. Name is required for Non-Individual, Taxpayer Name for Individual;
// Trade Name is always required regardless of classification.
export function validateCompanyPayload(payload: CompanyFormPayload): string | null {
  const tinErr = tinError(payload.tin, { required: true });
  if (tinErr) return tinErr;
  if (!payload.tradeName?.trim()) return "Trade Name is required";
  if (!payload.businessAddress?.trim()) return "Business Address is required";
  if (!payload.zipCode?.trim()) return "Zip Code is required";
  if (!payload.rdoCode?.trim()) return "RDO is required";

  if (payload.taxClassification === "NON_INDIVIDUAL" && !payload.registeredName?.trim()) {
    return "Registered Name is required for Non-Individual taxpayers";
  }
  if (payload.taxClassification === "INDIVIDUAL") {
    if (!payload.taxpayerLastName?.trim() || !payload.taxpayerFirstName?.trim()) {
      return "Taxpayer Last Name and First Name are required for Individual taxpayers";
    }
  }
  if (payload.periodType === "FISCAL") {
    if (!payload.fiscalMonthEnd || payload.fiscalMonthEnd < 1 || payload.fiscalMonthEnd > 12) {
      return "Fiscal Month End (1-12) is required when Period Type is Fiscal";
    }
  }
  return firstSpecialCharError({
    "Registered Name": payload.registeredName,
    "Taxpayer last name": payload.taxpayerLastName,
    "Taxpayer first name": payload.taxpayerFirstName,
    "Taxpayer middle name": payload.taxpayerMiddleName,
    "Trade Name": payload.tradeName,
    "Business address": payload.businessAddress,
    Barangay: payload.barangay,
    "Authorized representative": payload.authorizedRep,
  });
}
