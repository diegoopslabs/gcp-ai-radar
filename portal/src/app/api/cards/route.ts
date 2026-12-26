import { NextResponse } from "next/server";
import { listRadarCards } from "@/lib/firestore";

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const pattern = searchParams.get("pattern")?.trim();
  const query = searchParams.get("q")?.trim().toLowerCase();

  const cards = await listRadarCards();

  const filtered = cards.filter((card) => {
    const matchesPattern =
      !pattern ||
      pattern === "All" ||
      card.patterns.some((item) => item.toLowerCase() === pattern.toLowerCase());

    const matchesQuery =
      !query ||
      card.title.toLowerCase().includes(query) ||
      card.summary.toLowerCase().includes(query) ||
      card.architectNotes.toLowerCase().includes(query) ||
      card.pocSpec.gcpServices.some((svc) => svc.toLowerCase().includes(query));

    return matchesPattern && matchesQuery;
  });

  return NextResponse.json({
    cards: filtered,
    total: filtered.length,
  });
}
