// ARbixo E-Invoicing User Manual, shown at /einvoicing/manual (app/(app)/einvoicing/manual).
// Plain markdown: # / ## / ### headings, paragraphs, **bold**, "1." and "-" lists
// and pipe tables. Rendered by components/SimpleMarkdown.tsx.
// Mirrors the Claude Docs copy of the manual; edit here to change the in-app page.

export const EINVOICING_MANUAL_MD = `
ARbixo E-Invoicing issues numbered sales invoices, credit notes and debit notes, sends them to the BIR Electronic Invoicing System (EIS), and tracks each document's BIR status. It is the third app next to Accounting and Payroll.

## 1. About the app

Open E-Invoicing from the app launcher after you log in. You can switch apps any time from the launcher.

### TEST and LIVE mode

| Mode | What happens on submit | When to use |
| --- | --- | --- |
| TEST | A built-in simulator checks the document and returns an acknowledgement number starting with ACK-TEST. Nothing is sent to the BIR. | Training and trying out the workflow |
| LIVE | Refused with "EIS not configured" until the company's BIR EIS accreditation and API credentials are connected. | After BIR onboarding is complete |

While the company is in TEST mode, the dashboard shows a TEST banner so no one mistakes a test acknowledgement for a real one.

**Not yet included:** posting e-invoices to the Accounting books, emailing invoices to customers, and Excel import.

### The E-Invoicing menu

| Menu item | What it is for |
| --- | --- |
| Dashboard | Sales and e-invoice counts, trend chart, BIR status, recent e-invoices, quick actions |
| Sales invoices | Create, issue, print and submit sales invoices |
| Credit / debit notes | Adjust issued invoices |
| BIR e-invoice submission | Submit issued documents to the BIR, one at a time or in bulk |
| Reports & analytics | Monthly summary, sales by customer, register, CSV export |
| Setup › Customers | Buyers (shared with ARbixo Accounting) |
| Setup › Products & services | What you sell, with price and VAT treatment |
| Setup › E-invoicing settings | Number series, VAT pricing, TEST/LIVE mode, auto-submit |
| Setup › Branches, Company details | Shared with ARbixo Accounting |
| Setup › User manual | This page |

## 2. Getting started

Do these four steps once per company before issuing the first e-invoice. Only users who can post may change settings, customers and products.

1. **Company details.** Enter the registered name, TIN and address. Until they are set, the dashboard and reports say "Complete company setup first." The BIR rejects documents without a seller TIN.
2. **E-invoicing settings.** Set the number series, invoice defaults and BIR EIS connection (below), then press **Save settings**.
3. **Customers.** Add each buyer with registered name, type (company or individual), TIN in 000-000-000-00000 format, and address. Tick VAT-registered or Government agency where they apply. This is the same customer list Accounting uses.
4. **Products & services.** Add what you sell with a code, name, unit, unit price and VAT treatment (VATable, zero-rated or exempt). Tick Service for services. Products fill invoice lines automatically.

### E-invoicing settings

| Setting | What it does |
| --- | --- |
| Number series | A prefix and next number per type. Defaults are SI (sales invoices), CN (credit notes) and DN (debit notes); numbers look like SI-2026-000001 |
| Default terms | Pre-filled on new documents, e.g. Net 30 |
| Footer note | Printed at the bottom of invoices |
| Unit prices include VAT | On: ₱112 entered = ₱100 net + ₱12 VAT. Off: 12% VAT is added on top |
| BIR EIS connection | TEST or LIVE, the EIS accreditation number and client ID |
| Submit automatically when issued | On: each document goes to the BIR the moment it is issued |

A number is assigned only when a document is issued, so saving or deleting drafts never leaves gaps in the series.

## 3. Dashboard

The dashboard shows the period chosen in the date range at the top; press **Apply** after changing it.

| Card | What it counts |
| --- | --- |
| Total sales (₱) | Issued documents in the period, credit notes subtracted, with the change vs the prior period |
| E-invoices issued | Number of issued documents, with the change vs the prior period |
| Submitted to BIR | Issued documents sent to the BIR, and their share of all issued |
| BIR acknowledged | Documents the BIR accepted, and their share of all issued |
| For action | Documents not yet submitted or that failed; **View** opens BIR e-invoice submission |

Below the cards:

- **Sales & e-invoicing trend:** six months of sales amount and number of e-invoices.
- **BIR e-invoice status:** a donut of acknowledged, processing, failed, not submitted and cancelled.
- **Recent e-invoices:** the latest documents; click a number to open it, or **View all** for the full list.
- **Quick actions:** create e-invoice, credit note or debit note; add customer; products & services; submit to BIR; reports; settings.

## 4. Sales invoices

An invoice starts as an editable draft and becomes locked and numbered when you issue it.

1. Go to **Sales invoices** and press **+ New sales invoice**, or use **Create e-invoice** on the dashboard.
2. Pick the customer. Their registered name, TIN, address and email fill in. For a one-off buyer, choose **Walk-in / type the buyer below** and type the details.
3. Set the **Date**, **Due date** and **Terms**.
4. Add lines with **+ Add line**. Choosing a product fills the description, unit and unit price. Enter quantity and any discount, and set each line's VAT: VATable, zero-rated or exempt.
5. Check the totals: VATable sales, zero-rated sales, VAT-exempt sales, discounts given, VAT (12%) and **Total amount due**.
6. Press **Save draft** to finish later, or **Save & issue sales invoice** to assign the next number and lock it.

The total must be above zero to issue. If auto-submit is on in settings, the invoice goes to the BIR the moment it is issued.

**After issuing**, the invoice page shows its BIR status and these buttons:

- **Submit to BIR** (or **Resubmit to BIR** after a failure).
- **Print / PDF:** a printable invoice with a QR code and, once acknowledged, the BIR acknowledgement number. Use the browser's print dialog to save it as PDF.
- **Credit note** and **Debit note:** start a note already linked to this invoice.
- **Cancel:** see section 7.

An issued invoice can't be edited. To correct it, issue a credit or debit note.

## 5. Credit and debit notes

A credit note reduces an issued invoice (returns, price adjustments); a debit note adds to it (additional charges). Both must point to an issued invoice.

1. Open the issued invoice and press **Credit note** or **Debit note**. The buyer details and the invoice link fill in. Or go to **Credit / debit notes**, press **+ New credit note** or **+ New debit note**, and pick the invoice from **Select an issued invoice…**.
2. Enter the **Reason**, e.g. "Returned goods" or "Additional charges".
3. Add the lines being credited or charged, the same way as on an invoice.
4. Press **Save & issue credit note** (or debit note). Notes are numbered in their own series (CN-…, DN-…) and are submitted to the BIR like invoices.

In reports and totals, credit notes are subtracted from sales.

## 6. BIR e-invoice submission

Every issued document must reach the BIR with status Acknowledged. Submit one document from its own page, or many at once.

### Submit many at once

1. Open **BIR e-invoice submission**. It lists every issued document that isn't acknowledged yet.
2. Tick the documents, or **Select all**.
3. Press **Submit selected**. Each row's BIR status updates when done.

When the list is empty it reads "All issued documents are acknowledged. Nothing to submit."

### BIR statuses

| Status | Meaning | What to do |
| --- | --- | --- |
| Not submitted | Issued but not yet sent | Submit it |
| Processing | Sent; waiting for the BIR's answer | Wait, then check again |
| Acknowledged | Accepted; the acknowledgement number is on the document and the printout | Nothing |
| Failed | Not accepted; the reason is shown | Fix the cause, then **Resubmit to BIR** |

### Common reasons for Failed

- The company TIN or address is missing in Company details.
- The buyer TIN isn't a valid TIN.
- A credit or debit note doesn't reference an invoice.
- A non-VAT company charged VAT, or the totals don't add up.

The document page keeps a submission history with every attempt, its mode (TEST or LIVE), result and message. A document can't be submitted again once acknowledged.

## 7. Cancelling and deleting documents

| Document state | Allowed | How |
| --- | --- | --- |
| Draft | Delete it completely | **Delete draft**, then confirm. No number is used. |
| Issued, not acknowledged by the BIR | Cancel it | **Cancel**, then type the reason. It stays on file as Cancelled with its number. |
| Issued, with issued credit/debit notes against it | Not yet | Cancel those notes first |
| Acknowledged by the BIR | Can't be cancelled | Issue a credit note instead |

Cancelled documents are left out of sales totals and reports.

## 8. Reports and CSV export

**Reports & analytics** summarises issued e-invoices for the date range you set; press **Run** after changing it. Drafts and cancelled documents are left out, and credit notes are subtracted.

- A monthly summary: documents, VATable, zero-rated and exempt sales, VAT and total.
- Sales by customer.
- The full register: date, number, type, customer and TIN, amounts, BIR status and acknowledgement number.

**Export CSV** downloads the register for the same range, ready for Excel. Credit-note amounts are shown as negatives.

## 9. User access and troubleshooting

**Giving a user access.** Admins see E-Invoicing automatically. For other users, an admin opens **Admin › Users**, edits the user and ticks **E-Invoicing** under apps. Users who can post may change settings, customers and products; others can view.

| Message or problem | Cause and fix |
| --- | --- |
| "You don't have access to ARbixo E-Invoicing in this company." | E-Invoicing isn't ticked for you. Ask an admin to tick it in Admin › Users. |
| "Complete company setup first." | Enter the company TIN and address in Company details. |
| "Only drafts can be edited." | The document is issued. Correct it with a credit or debit note. |
| "The total must be above zero before issuing." | Add at least one line with an amount. |
| "That number is already used." | Raise the next number for that series in E-invoicing settings, then issue again. |
| "A note can only adjust an issued invoice." | Pick an issued (not draft or cancelled) invoice for the note. |
| "The BIR already acknowledged this document." | Acknowledged documents can't be cancelled. Issue a credit note. |
| "Issued credit/debit notes reference this invoice." | Cancel those notes before cancelling the invoice. |
| LIVE submission fails with "EIS not configured" | The company isn't connected to the BIR EIS yet. Switch back to TEST until accreditation and credentials are in place. |

**Is a TEST acknowledgement valid with the BIR?** No. ACK-TEST numbers come from ARbixo's simulator, and nothing reaches the BIR until LIVE mode is connected.
`;
