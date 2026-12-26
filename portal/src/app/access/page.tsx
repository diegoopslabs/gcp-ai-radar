import { headers } from "next/headers";
import { AccessApprovalsPanel } from "@/components/AccessApprovalsPanel";
import { isAdminEmail, listAccessRequests } from "@/lib/access-requests";
import { getDisplayIapUser } from "@/lib/iap";

export const dynamic = "force-dynamic";

export default async function AccessPage() {
  const requestHeaders = await headers();
  const iapUser = await getDisplayIapUser(requestHeaders);
  const isAdmin = isAdminEmail(iapUser.email);
  const requests = isAdmin ? await listAccessRequests() : [];

  return (
    <AccessApprovalsPanel
      initialRequests={requests}
      iapUser={iapUser}
      isAdmin={isAdmin}
    />
  );
}
