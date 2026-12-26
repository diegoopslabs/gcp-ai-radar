variable "project_id" {
  type = string
}

variable "github_org" {
  type = string
}

variable "github_repo" {
  type = string
}

resource "google_iam_workload_identity_pool" "github" {
  project                   = var.project_id
  workload_identity_pool_id = "github-actions-radar-pool"
  display_name              = "GitHub Actions (diegoopslabs)"
  description               = "OIDC Workload Identity Pool for diegoopslabs/* repositories."
}

resource "google_iam_workload_identity_pool_provider" "github_oidc" {
  project                            = var.project_id
  workload_identity_pool_id          = google_iam_workload_identity_pool.github.workload_identity_pool_id
  workload_identity_pool_provider_id = "github-oidc"
  display_name                       = "GitHub Actions OIDC Provider"

  attribute_mapping = {
    "google.subject"             = "assertion.sub"
    "attribute.actor"            = "assertion.actor"
    "attribute.repository"       = "assertion.repository"
    "attribute.repository_owner" = "assertion.repository_owner"
    "attribute.ref"              = "assertion.ref"
  }

  # Restrict OIDC tokens strictly to the diegoopslabs GitHub organization/owner
  attribute_condition = "assertion.repository_owner == '${var.github_org}'"

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}

resource "google_service_account" "github_deployer" {
  project      = var.project_id
  account_id   = "gh-actions-ai-radar"
  display_name = "GitHub Actions Deployer (GCP AI Radar)"
  description  = "Keyless OIDC deployment service account for diegoopslabs/gcp-ai-radar."
}

# Allow all repositories under diegoopslabs/* to impersonate the deployer via WIF
resource "google_service_account_iam_member" "wif_binding" {
  service_account_id = google_service_account.github_deployer.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github.name}/attribute.repository_owner/${var.github_org}"
}

locals {
  deployer_roles = toset([
    "roles/artifactregistry.writer",
    "roles/iam.serviceAccountUser",
    "roles/run.admin",
  ])
}

resource "google_project_iam_member" "deployer_roles" {
  for_each = local.deployer_roles

  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.github_deployer.email}"
}

output "workload_identity_provider_name" {
  value = google_iam_workload_identity_pool_provider.github_oidc.name
}

output "deployer_service_account_email" {
  value = google_service_account.github_deployer.email
}
