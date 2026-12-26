import { NextResponse } from "next/server";
import { getRadarCardById, updateCardDeploymentStatus } from "@/lib/firestore";
import { provisionPocRepository } from "@/lib/github";
import { IapAuthError, verifyIapHeaders } from "@/lib/iap";
import type { TriggerPocRequest } from "@/types/radar";

function isValidTriggerRequest(body: unknown): body is TriggerPocRequest {
  if (typeof body !== "object" || body === null) {
    return false;
  }
  const candidate = body as Record<string, unknown>;
  return (
    typeof candidate.cardId === "string" &&
    candidate.cardId.trim().length > 0 &&
    typeof candidate.repoName === "string" &&
    candidate.repoName.trim().length > 0 &&
    typeof candidate.targetRegion === "string" &&
    candidate.targetRegion.trim().length > 0 &&
    typeof candidate.makePrivate === "boolean"
  );
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    // Mandatory IAP JWT verification before executing any GitHub provisioning action
    const iapUser = await verifyIapHeaders(request.headers);

    const body: unknown = await request.json();
    if (!isValidTriggerRequest(body)) {
      return NextResponse.json(
        { ok: false, message: "Invalid trigger-poc payload." },
        { status: 400 },
      );
    }

    const card = await getRadarCardById(body.cardId);
    if (!card) {
      return NextResponse.json(
        { ok: false, message: `Radar card '${body.cardId}' was not found.` },
        { status: 404 },
      );
    }

    const result = await provisionPocRepository({
      card,
      repoName: body.repoName,
      targetRegion: body.targetRegion,
      makePrivate: body.makePrivate,
      triggeredBy: iapUser.email,
    });

    await updateCardDeploymentStatus(card.id, "In Progress", result.repoUrl);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof IapAuthError) {
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: error.statusCode },
      );
    }

    const message =
      error instanceof Error
        ? error.message
        : "Unexpected error while provisioning PoC.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
