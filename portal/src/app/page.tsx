import { headers } from "next/headers";
import { RadarPortal } from "@/components/RadarPortal";
import { listRadarCards } from "@/lib/firestore";
import { getDisplayIapUser } from "@/lib/iap";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const requestHeaders = await headers();
  const [cards, iapUser] = await Promise.all([
    listRadarCards(),
    getDisplayIapUser(requestHeaders),
  ]);

  return <RadarPortal initialCards={cards} iapUser={iapUser} />;
}
