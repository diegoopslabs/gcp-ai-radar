import { OAuth2Client } from "google-auth-library";
import type { IapUser } from "@/types/radar";

const IAP_ASSERTION_HEADER = "x-goog-iap-jwt-assertion";
const IAP_ISSUER = "https://cloud.google.com/iap";

const oauthClient = new OAuth2Client();

export class IapAuthError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = "IapAuthError";
    this.statusCode = statusCode;
  }
}

/**
 * Verifies the Google Cloud Identity-Aware Proxy (IAP) JWT assertion header.
 *
 * Strictly enforces cryptographic verification against Google's rotating IAP public
 * keys in production. Includes an explicit local-development bypass strictly gated
 * on NODE_ENV === "development".
 */
export async function verifyIapHeaders(headers: Headers): Promise<IapUser> {
  const assertion = headers.get(IAP_ASSERTION_HEADER);

  if (!assertion) {
    if (process.env.NODE_ENV === "development") {
      return {
        email: process.env.DEV_IAP_USER_EMAIL ?? "diego@diegoopslabs.dev",
        subject: "accounts.google.com:local-dev-user",
        isDevBypass: true,
      };
    }
    throw new IapAuthError("Missing X-Goog-IAP-JWT-Assertion header.", 401);
  }

  const expectedAudience = process.env.IAP_AUDIENCE;
  if (!expectedAudience) {
    throw new IapAuthError(
      "Server misconfiguration: IAP_AUDIENCE is not set.",
      500,
    );
  }

  try {
    const response = await oauthClient.getIapPublicKeys();
    const ticket = await oauthClient.verifySignedJwtWithCertsAsync(
      assertion,
      response.pubkeys,
      expectedAudience,
      [IAP_ISSUER],
    );
    const payload = ticket.getPayload();

    if (!payload?.email || !payload.sub) {
      throw new IapAuthError("IAP JWT payload missing email or subject.", 403);
    }

    return {
      email: payload.email,
      subject: payload.sub,
      isDevBypass: false,
    };
  } catch (error) {
    if (error instanceof IapAuthError) {
      throw error;
    }
    throw new IapAuthError("Invalid or expired IAP JWT assertion.", 401);
  }
}

/**
 * Best-effort reader for Server Components to display the signed-in IAP badge.
 * Never used to authorize mutations — mutating routes must call verifyIapHeaders().
 */
export async function getDisplayIapUser(headers: Headers): Promise<IapUser> {
  try {
    return await verifyIapHeaders(headers);
  } catch {
    const fallbackHeader = headers.get("x-goog-authenticated-user-email");
    if (fallbackHeader) {
      return {
        email: fallbackHeader.replace(/^accounts\.google\.com:/, ""),
        subject: fallbackHeader,
        isDevBypass: false,
      };
    }
    return {
      email: "unauthenticated@iap-required",
      subject: "unknown",
      isDevBypass: false,
    };
  }
}
