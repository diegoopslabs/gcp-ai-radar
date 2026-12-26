import { headers } from "next/headers";
import { RadarPortal } from "@/components/RadarPortal";
import { isAdminEmail, listAccessRequests } from "@/lib/access-requests";
import { listRadarCards } from "@/lib/firestore";
import { getDisplayIapUser } from "@/lib/iap";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const requestHeaders = await headers();
  const [cards, iapUser] = await Promise.all([
    listRadarCards(),
    getDisplayIapUser(requestHeaders),
  ]);
  const isAdmin = isAdminEmail(iapUser.email);
  const pendingCount = isAdmin
    ? (await listAccessRequests()).filter((item) => item.status === "Pending")
        .length
    : 0;

  return (
    <RadarPortal
      initialCards={cards}
      iapUser={iapUser}
      isAdmin={isAdmin}
      pendingCount={pendingCount}
    />
  );
}
