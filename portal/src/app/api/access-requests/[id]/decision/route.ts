import { NextResponse } from "next/server";
import { decideAccessRequest, isAdminEmail } from "@/lib/access-requests";
import { IapAuthError, verifyIapHeaders } from "@/lib/iap";
import type { AccessDecisionInput } from "@/types/access";

function isValidDecision(body: unknown): body is AccessDecisionInput {
  if (typeof body !== "object" || body === null) return false;
  const candidate = body as Record<string, unknown>;
  const validDecision =
    candidate.decision === "Approved" || candidate.decision === "Denied";
  const validNote =
    candidate.reviewNote === undefined ||
    (typeof candidate.reviewNote === "string" &&
      candidate.reviewNote.length <= 500);
  return validDecision && validNote;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const iapUser = await verifyIapHeaders(request.headers);
    if (!isAdminEmail(iapUser.email)) {
      return NextResponse.json(
        {
          ok: false,
          message: "Only designated portal owners can approve or deny access.",
        },
        { status: 403 },
      );
    }

    const { id } = await context.params;
    const body: unknown = await request.json();
    if (!isValidDecision(body)) {
      return NextResponse.json(
        { ok: false, message: "Decision must be 'Approved' or 'Denied'." },
        { status: 400 },
      );
    }

    const updated = await decideAccessRequest(
      id,
      body.decision,
      iapUser.email,
      body.reviewNote,
    );

    if (!updated) {
      return NextResponse.json(
        { ok: false, message: `Access request '${id}' was not found.` },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      request: updated,
      message: `Request ${updated.id} marked as ${updated.status} by ${iapUser.email}.`,
    });
  } catch (error) {
    if (error instanceof IapAuthError) {
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "Failed to record access decision." },
      { status: 500 },
    );
  }
}
