import { headers } from "next/headers";
import { DeepMindShowcase } from "@/components/DeepMindShowcase";
import { isAdminEmail, listAccessRequests } from "@/lib/access-requests";
import { getDisplayIapUser } from "@/lib/iap";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const requestHeaders = await headers();
  const iapUser = await getDisplayIapUser(requestHeaders);
  const isAdmin = isAdminEmail(iapUser.email);
  const pendingCount = isAdmin
    ? (await listAccessRequests()).filter((item) => item.status === "Pending")
        .length
    : 0;

  return (
    <DeepMindShowcase
      iapUser={iapUser}
      isAdmin={isAdmin}
      pendingCount={pendingCount}
    />
  );
}
