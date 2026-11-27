"use client";

import { QRCodeSVG } from "qrcode.react";

// QR on the printed e-invoice: document no. | seller TIN | date | total | EIS acknowledgement no.
export function InvoiceQr({ value }: { value: string }) {
  return <QRCodeSVG value={value} size={72} level="M" />;
}
