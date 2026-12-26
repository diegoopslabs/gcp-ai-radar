import { NextResponse } from "next/server";
import {
  createAccessRequest,
  isAdminEmail,
  listAccessRequests,
} from "@/lib/access-requests";
import { IapAuthError, verifyIapHeaders } from "@/lib/iap";
import type { CreateAccessRequestInput } from "@/types/access";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validatePayload(body: unknown): CreateAccessRequestInput | null {
  if (typeof body !== "object" || body === null) return null;
  const data = body as Record<string, unknown>;

  if (
    typeof data.fullName !== "string" ||
    data.fullName.trim().length < 2 ||
    data.fullName.trim().length > 100
  ) {
    return null;
  }
  if (
    typeof data.email !== "string" ||
    !EMAIL_PATTERN.test(data.email.trim()) ||
    data.email.trim().length > 160
  ) {
    return null;
  }
  if (
    typeof data.organization !== "string" ||
    data.organization.trim().length < 2 ||
    data.organization.trim().length > 120
  ) {
    return null;
  }
  if (
    typeof data.reason !== "string" ||
    data.reason.trim().length < 10 ||
    data.reason.trim().length > 1000
  ) {
    return null;
  }

  const githubHandle =
    typeof data.githubHandle === "string"
      ? data.githubHandle.trim().replace(/^@/, "").slice(0, 64)
      : undefined;

  return {
    fullName: data.fullName.trim(),
    email: data.email.trim().toLowerCase(),
    organization: data.organization.trim(),
    githubHandle,
    reason: data.reason.trim(),
  };
}

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const iapUser = await verifyIapHeaders(request.headers);
    if (!isAdminEmail(iapUser.email)) {
      return NextResponse.json(
        { ok: false, message: "Admin approval permissions required." },
        { status: 403 },
      );
    }

    const requests = await listAccessRequests();
    return NextResponse.json({ ok: true, requests });
  } catch (error) {
    if (error instanceof IapAuthError) {
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "Failed to load access requests." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    await verifyIapHeaders(request.headers);

    const body: unknown = await request.json();
    const input = validatePayload(body);
    if (!input) {
      return NextResponse.json(
        {
          ok: false,
          message:
            "Please provide a valid full name, email address, organization, and reason (at least 10 characters).",
        },
        { status: 400 },
      );
    }

    const created = await createAccessRequest(input);
    return NextResponse.json(
      {
        ok: true,
        request: created,
        message:
          "Access request submitted and queued for explicit owner approval.",
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof IapAuthError) {
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: error.statusCode },
      );
    }
    return NextResponse.json(
      { ok: false, message: "Failed to submit access request." },
      { status: 500 },
    );
  }
}
