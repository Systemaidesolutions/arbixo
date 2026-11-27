import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { appForRequestPath, currentRequestPath } from "@/lib/appAccess";
import { APP_COOKIE, isAppKey, type AppKey } from "@/lib/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUserRecord } from "@/lib/currentUser";
import { getAdminActingAsCompanyId } from "@/lib/adminActingAs";
import { resolveActiveCompanyId, getAccessibleCompanies, resolveActiveCompanyApps } from "@/lib/userCompanyAccess";
import { brandingFlags } from "@/lib/branding";
import { cleanDenied, pageRequirement, unmet } from "@/lib/userPermissions";
import { AppShell } from "@/components/AppShell";
import type { SessionPayload } from "@/lib/auth";
import type { SubscriberSubtype } from "@prisma/client";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // middleware.ts already redirects requests with no valid session token to
  // /login. This second check hits the database so it also catches accounts
  // that were disabled or deleted *after* their session token was issued —
  // the stateless JWT itself can't know that. Runs once per navigation.
  // Fetch the user record and branding flags together — they're independent.
  const [record, branding] = await Promise.all([getCurrentUserRecord(), brandingFlags()]);
  if (!record || record.isDisabled) {
    redirect("/login");
  }

  // A company disabled after the session was issued kicks its users out on
  // their next navigation (a lapsed subscription does not). We also grab the
  // trade name here to show in the header. An admin acting inside a company
  // (lib/adminActingAs.ts) gets the same treatment EXCEPT the disabled
  // check — support access shouldn't be blocked by the very thing they
  // might be there to help fix.
  let companyName: string | null = null;
  let hasCompanyLogo = false;
  let actingAsCompanyName: string | null = null;
  let switcherCompanies: { id: string; tradeName: string }[] = [];
  let activeCompanyId: string | null = null;

  if (record.role === "USER") {
    activeCompanyId = await resolveActiveCompanyId(record);
    if (activeCompanyId) {
      const company = await prisma.company.findUnique({
        where: { id: activeCompanyId },
        select: { isActive: true, tradeName: true, logoUrl: true },
      });
      if (company && !company.isActive) {
        redirect("/login");
      }
      companyName = company?.tradeName ?? null;
      hasCompanyLogo = !!company?.logoUrl;
    }
    // Only worth fetching the switcher's company list when there's more
    // than the one (primary) company to switch between.
    const accessible = await getAccessibleCompanies(record.id, record.companyId);
    if (accessible.length > 1) {
      switcherCompanies = accessible.map((c) => ({ id: c.id, tradeName: c.tradeName }));
    }
  } else if (record.role === "ADMIN") {
    const actingAsCompanyId = getAdminActingAsCompanyId();
    if (actingAsCompanyId) {
      const company = await prisma.company.findUnique({
        where: { id: actingAsCompanyId },
        select: { tradeName: true, logoUrl: true },
      });
      if (company) {
        companyName = company.tradeName;
        hasCompanyLogo = !!company.logoUrl;
        actingAsCompanyName = company.tradeName;
      }
    }
  }

  // App access: a page of an app this user isn't assigned goes back to the
  // launcher, which only offers their apps.
  // Per company: a user can have Accounting in one company and Payroll in another.
  const allowedApps = await resolveActiveCompanyApps(record);
  const pathApp = appForRequestPath(currentRequestPath());
  if (pathApp && !allowedApps.includes(pathApp)) redirect("/apps");
  const rawApp = cookies().get(APP_COOKIE)?.value;
  const cookieApp: AppKey = isAppKey(rawApp) ? rawApp : "accounting";
  const selectedApp: AppKey = allowedApps.includes(cookieApp) ? cookieApp : allowedApps[0];

  // Access groups (Admin › User access): a page this user's access doesn't
  // cover shows the no-access page instead. Admins (also acting inside a
  // company) are never restricted.
  const denied = record.role === "USER" ? cleanDenied(record.deniedPermissions) : [];
  const path = currentRequestPath();
  const missing = unmet(denied, pageRequirement(path));
  if (missing) redirect(`/no-access?need=${missing.join(",")}`);

  const user: SessionPayload = { sub: record.id, email: record.email, role: record.role };

  // For nav/capability purposes, an admin acting inside a company presents
  // exactly like that company's own Manager — see getCurrentCapability in
  // lib/currentUser.ts for the same logic applied server-side to API routes.
  const effectiveRole: "ADMIN" | "USER" = actingAsCompanyName ? "USER" : record.role;
  const effectiveSubtype: SubscriberSubtype | null = actingAsCompanyName ? "MANAGER" : record.subscriberSubtype;

  return (
    <AppShell
      user={user}
      role={effectiveRole}
      subtype={effectiveSubtype}
      branding={branding}
      companyName={companyName}
      userName={record.name}
      hasPhoto={!!record.photoUrl}
      hasCompanyLogo={hasCompanyLogo}
      actingAsCompanyName={actingAsCompanyName}
      switcherCompanies={switcherCompanies}
      activeCompanyId={activeCompanyId}
      selectedApp={selectedApp}
      appCount={allowedApps.length}
      denied={denied}
    >
      {children}
    </AppShell>
  );
}
