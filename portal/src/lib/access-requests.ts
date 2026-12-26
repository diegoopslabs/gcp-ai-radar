import { Firestore } from "@google-cloud/firestore";
import { randomUUID } from "crypto";
import type {
  AccessRequest,
  AccessRequestStatus,
  CreateAccessRequestInput,
} from "@/types/access";

const DEFAULT_ADMIN_EMAILS = [
  "alien@kubedog.dev",
  "diego@diegoopslabs.dev",
];

let firestoreClient: Firestore | null = null;

// In-memory store strictly for local dev when Firestore is disabled
const localMemoryRequests: AccessRequest[] = [
  {
    id: "req-demo-001",
    fullName: "Elena Vance",
    email: "elena@kubedog.dev",
    organization: "Platform Engineering",
    githubHandle: "elenavance",
    reason:
      "Evaluating the MCP BigQuery Toolbox and ADK memory bank blueprints for our Q1 internal agent platform.",
    status: "Pending",
    createdAt: "2026-12-26T14:20:00.000Z",
  },
  {
    id: "req-demo-002",
    fullName: "Marcus Chen",
    email: "marcus@kubedog.dev",
    organization: "Cloud SRE",
    githubHandle: "mchen-sre",
    reason:
      "Need access to test the A2A incident triage mesh blueprint and review Terraform WIF modules.",
    status: "Approved",
    createdAt: "2026-12-24T18:05:00.000Z",
    reviewedBy: "alien@kubedog.dev",
    reviewedAt: "2026-12-25T09:15:00.000Z",
    reviewNote: "Approved for Cloud SRE blueprint evaluations.",
  },
];

function isFirestoreConfigured(): boolean {
  return (
    process.env.FIRESTORE_ENABLED === "true" &&
    Boolean(process.env.GOOGLE_CLOUD_PROJECT)
  );
}

function getFirestore(): Firestore {
  if (!firestoreClient) {
    firestoreClient = new Firestore({
      projectId: process.env.GOOGLE_CLOUD_PROJECT,
    });
  }
  return firestoreClient;
}

function getAccessCollection(): string {
  return process.env.ACCESS_REQUESTS_COLLECTION ?? "access_requests";
}

export function isAdminEmail(email: string): boolean {
  const configured = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);

  const allowlist =
    configured.length > 0 ? configured : DEFAULT_ADMIN_EMAILS;

  return allowlist.includes(email.trim().toLowerCase());
}

export async function listAccessRequests(): Promise<AccessRequest[]> {
  if (!isFirestoreConfigured()) {
    return [...localMemoryRequests].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
  }

  try {
    const snapshot = await getFirestore()
      .collection(getAccessCollection())
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();

    if (snapshot.empty) {
      return [];
    }

    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<AccessRequest, "id">),
    }));
  } catch (error) {
    console.warn(
      "Firestore access_requests unavailable; returning empty list:",
      error,
    );
    return [];
  }
}

export async function createAccessRequest(
  input: CreateAccessRequestInput,
): Promise<AccessRequest> {
  const record: AccessRequest = {
    id: `req-${randomUUID().slice(0, 8)}`,
    fullName: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    organization: input.organization.trim(),
    githubHandle: input.githubHandle?.trim() || undefined,
    reason: input.reason.trim(),
    status: "Pending",
    createdAt: new Date().toISOString(),
  };

  if (!isFirestoreConfigured()) {
    localMemoryRequests.unshift(record);
    return record;
  }

  const { id, ...docBody } = record;
  const cleanBody = Object.fromEntries(
    Object.entries(docBody).filter(([, value]) => value !== undefined),
  );
  await getFirestore().collection(getAccessCollection()).doc(id).set(cleanBody);
  return record;
}

export async function decideAccessRequest(
  requestId: string,
  decision: Extract<AccessRequestStatus, "Approved" | "Denied">,
  reviewedBy: string,
  reviewNote?: string,
): Promise<AccessRequest | null> {
  const reviewedAt = new Date().toISOString();
  const cleanNote = reviewNote?.trim() || undefined;

  if (!isFirestoreConfigured()) {
    const index = localMemoryRequests.findIndex((item) => item.id === requestId);
    if (index === -1) return null;
    const existing = localMemoryRequests[index];
    if (!existing) return null;
    const updated: AccessRequest = {
      ...existing,
      status: decision,
      reviewedBy,
      reviewedAt,
      reviewNote: cleanNote,
    };
    localMemoryRequests[index] = updated;
    return updated;
  }

  const docRef = getFirestore().collection(getAccessCollection()).doc(requestId);
  const existingSnap = await docRef.get();
  if (!existingSnap.exists) {
    return null;
  }

  const patch: Record<string, string> = {
    status: decision,
    reviewedBy,
    reviewedAt,
  };
  if (cleanNote) {
    patch.reviewNote = cleanNote;
  }

  await docRef.set(patch, { merge: true });
  const refreshed = await docRef.get();
  return {
    id: refreshed.id,
    ...(refreshed.data() as Omit<AccessRequest, "id">),
  };
}
