export type AccessRequestStatus = "Pending" | "Approved" | "Denied";

export interface AccessRequest {
  id: string;
  fullName: string;
  email: string;
  organization: string;
  githubHandle?: string;
  reason: string;
  status: AccessRequestStatus;
  createdAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface CreateAccessRequestInput {
  fullName: string;
  email: string;
  organization: string;
  githubHandle?: string;
  reason: string;
}

export interface AccessDecisionInput {
  decision: "Approved" | "Denied";
  reviewNote?: string;
}
