import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_CHART_OF_ACCOUNTS } from "@/lib/defaultChartOfAccounts";
import { COOPERATIVE_CHART_OF_ACCOUNTS } from "@/lib/cooperativeChartOfAccounts";

const norm = (s: string) => s.trim().toLowerCase();

/**
 * Which default chart a company gets depends on its legal entity type —
 * a cooperative's statutory chart (CDA MC 2022-24) looks nothing like a
 * regular business's. Every other company type (including null/unset) gets
 * the general default.
 */
async function defaultChartFor(companyId: string) {
  const company = await prisma.company.findUnique({ where: { id: companyId }, select: { companyType: true } });
  return company?.companyType === "COOPERATIVE" ? COOPERATIVE_CHART_OF_ACCOUNTS : DEFAULT_CHART_OF_ACCOUNTS;
}

/**
 * Seeds the default chart (headings + a baseline set of posting accounts)
 * into a company. Safe to run on a company that already has accounts:
 * existing codes are skipped, and only accounts this call newly created are
 * (re)parented — a pre-existing account that happens to share a code is
 * never touched, posting or heading. Uses a bulk createMany + raw parent
 * UPDATEs so it doesn't flood the audit trail.
 *
 * Returns how many accounts were newly created.
 */
export async function seedDefaultChart(companyId: string): Promise<number> {
  const chart = await defaultChartFor(companyId);
  const before = await prisma.account.findMany({ where: { companyId }, select: { code: true } });
  const existedBefore = new Set(before.map((a) => a.code));

  const result = await prisma.account.createMany({
    skipDuplicates: true,
    data: chart.map((a) => ({
      companyId,
      code: a.code,
      title: a.title,
      accountType: a.accountType,
      classification: a.classification,
      normalBalance: a.normalBalance,
      sortOrder: a.sortOrder,
    })),
  });

  const existing = await prisma.account.findMany({
    where: { companyId },
    select: { id: true, code: true },
  });
  const byCode = new Map(existing.map((a) => [a.code, a]));

  // Only link codes this very call just inserted — never re-parent a
  // pre-existing account (the user's own, or from an earlier seed run) that
  // happens to share a code with the chart, even if it's a posting leaf
  // rather than a heading. Collected into one batched UPDATE rather than
  // one round-trip per account — the cooperative chart alone seeds ~350 of
  // these, which one-at-a-time risked timing out as a Vercel function.
  const links: Prisma.Sql[] = [];
  for (const a of chart) {
    if (!a.parentCode || existedBefore.has(a.code)) continue;
    const child = byCode.get(a.code);
    const parent = byCode.get(a.parentCode);
    if (child && parent) links.push(Prisma.sql`(${child.id}::text, ${parent.id}::text)`);
  }
  if (links.length) {
    await prisma.$executeRaw`
      UPDATE "Account" AS acc
      SET "parentAccountId" = v.parent_id
      FROM (VALUES ${Prisma.join(links)}) AS v(child_id, parent_id)
      WHERE acc.id = v.child_id
    `;
  }

  return result.count;
}

export type ChartSyncConflict = {
  code: string;
  standardTitle: string;
  existingAccountId: string;
  existingTitle: string;
  hasActivity: boolean;
};

export type ChartSyncResult = {
  companyId: string;
  companyName: string;
  created: number;
  conflicts: ChartSyncConflict[];
};

/**
 * Aligns one company's chart to the standard chart WITHOUT ever deleting or
 * overwriting an existing account — codes already used by that company for
 * something else (e.g. an older numbering scheme) are left untouched and
 * reported back as a conflict for manual review in the Chart of Accounts
 * screen, since blindly repurposing a code that may already have ledger
 * entries posted against it would corrupt those entries' meaning.
 */
export async function syncStandardChartForCompany(companyId: string, companyName: string): Promise<ChartSyncResult> {
  const existing = await prisma.account.findMany({
    where: { companyId },
    select: { id: true, code: true, title: true, accountType: true },
  });
  const byCode = new Map(existing.map((a) => [a.code, a]));

  const toCreate = DEFAULT_CHART_OF_ACCOUNTS.filter((a) => !byCode.has(a.code));
  const created = toCreate.length
    ? (
        await prisma.account.createMany({
          skipDuplicates: true,
          data: toCreate.map((a) => ({
            companyId,
            code: a.code,
            title: a.title,
            accountType: a.accountType,
            classification: a.classification,
            normalBalance: a.normalBalance,
            sortOrder: a.sortOrder,
          })),
        })
      ).count
    : 0;

  if (toCreate.length > 0) {
    const refreshed = await prisma.account.findMany({
      where: { companyId },
      select: { id: true, code: true, accountType: true },
    });
    const refreshedByCode = new Map(refreshed.map((a) => [a.code, a]));
    const createdCodes = new Set(toCreate.map((a) => a.code));
    for (const a of DEFAULT_CHART_OF_ACCOUNTS) {
      if (!a.parentCode || !createdCodes.has(a.code)) continue;
      const child = refreshedByCode.get(a.code);
      const parent = refreshedByCode.get(a.parentCode);
      if (child && parent && parent.accountType === "HEADING") {
        await prisma.$executeRaw`UPDATE "Account" SET "parentAccountId" = ${parent.id} WHERE id = ${child.id}`;
      }
    }
  }

  const conflictDefs = DEFAULT_CHART_OF_ACCOUNTS.filter((a) => {
    const ex = byCode.get(a.code);
    return ex && norm(ex.title) !== norm(a.title);
  });
  const conflicts: ChartSyncConflict[] = [];
  for (const a of conflictDefs) {
    const ex = byCode.get(a.code)!;
    const activityCount = await prisma.ledgerEntry.count({ where: { accountId: ex.id } });
    conflicts.push({
      code: a.code,
      standardTitle: a.title,
      existingAccountId: ex.id,
      existingTitle: ex.title,
      hasActivity: activityCount > 0,
    });
  }

  return { companyId, companyName, created, conflicts };
}

export type ChartResetResult = ChartSyncResult & {
  deletedCount: number;
  keptAccounts: { code: string; title: string }[];
};

/**
 * Wipes a company's entire chart of accounts and rebuilds it from scratch
 * using only the standard chart — no old codes carried over. Every existing
 * account is deleted, EXCEPT one that a Postgres FK constraint refuses to
 * let go (it still has ledger entries posted to it, a child account, or a
 * tax-posting-setup reference) — that's the safety net that keeps this from
 * destroying real transaction history, and any such account is left in
 * place and reported back so it can be reviewed manually. Runs several
 * passes so a heading only becomes deletable once its own children are gone.
 */
export async function resetCompanyToStandardChart(companyId: string, companyName: string): Promise<ChartResetResult> {
  let candidates = await prisma.account.findMany({ where: { companyId } });

  let deletedCount = 0;
  for (let pass = 0; pass < 8 && candidates.length > 0; pass++) {
    const stillThere: typeof candidates = [];
    for (const a of candidates) {
      try {
        await prisma.account.delete({ where: { id: a.id } });
        deletedCount++;
      } catch {
        stillThere.push(a);
      }
    }
    candidates = stillThere;
  }
  const keptAccounts = candidates.map((a) => ({ code: a.code, title: a.title }));

  const syncResult = await syncStandardChartForCompany(companyId, companyName);
  return { ...syncResult, deletedCount, keptAccounts };
}
