# Sign-in and permissions for .github/workflows/terraform.yml.
# The owner applies this by hand. The pipeline must never manage its own access.

locals {
  # Read settings only: no secret values, Firestore documents or container images.
  planner_permissions = [
    "artifactregistry.repositories.get",
    "cloudscheduler.jobs.get",
    "compute.backendServices.get",
    "compute.globalAddresses.get",
    "compute.globalForwardingRules.get",
    "compute.networkEndpointGroups.get",
    "compute.regionNetworkEndpointGroups.get",
    "compute.sslCertificates.get",
    "compute.targetHttpProxies.get",
    "compute.targetHttpsProxies.get",
    "compute.urlMaps.get",
    "datastore.databases.getMetadata",
    "datastore.indexes.get",
    "datastore.indexes.list",
    "dns.changes.get",
    "dns.managedZones.get",
    "dns.resourceRecordSets.get",
    "dns.resourceRecordSets.list",
    "iam.serviceAccounts.get",
    "iam.serviceAccounts.getIamPolicy",
    "iam.workloadIdentityPoolProviders.get",
    "iam.workloadIdentityPools.get",
    "iap.webServices.getIamPolicy",
    "pubsub.subscriptions.get",
    "pubsub.topics.get",
    "resourcemanager.projects.get",
    "resourcemanager.projects.getIamPolicy",
    "run.operations.get",
    "run.services.get",
    "run.services.getIamPolicy",
    "secretmanager.secrets.get",
    "secretmanager.secrets.getIamPolicy",
    "serviceusage.services.get",
    "serviceusage.services.list",
    "serviceusage.services.use",
  ]

  # Matches the list in .github/scripts/terraform-summary.jq. Left out on purpose:
  # project roles, service accounts, secrets, APIs, and deleting databases or services.
  applier_permissions = [
    "artifactregistry.repositories.update",
    "cloudscheduler.jobs.update",
    "compute.backendServices.create",
    "compute.backendServices.delete",
    "compute.backendServices.update",
    "compute.backendServices.use",
    "compute.globalOperations.get",
    "compute.networkEndpointGroups.use",
    "compute.regionNetworkEndpointGroups.create",
    "compute.regionNetworkEndpointGroups.delete",
    "compute.regionNetworkEndpointGroups.use",
    "compute.regionOperations.get",
    "compute.sslCertificates.create",
    "compute.sslCertificates.delete",
    "compute.targetHttpsProxies.setSslCertificates",
    "compute.targetHttpsProxies.setUrlMap",
    "compute.targetHttpsProxies.update",
    "compute.urlMaps.update",
    "compute.urlMaps.use",
    "datastore.indexes.create",
    "datastore.indexes.delete",
    "datastore.operations.get",
    "dns.changes.create",
    "dns.resourceRecordSets.create",
    "dns.resourceRecordSets.delete",
    "dns.resourceRecordSets.update",
    "iap.webServices.setIamPolicy",
    "pubsub.subscriptions.update",
    "pubsub.topics.update",
    "run.services.update",
  ]

  bucket_objects = "projects/_/buckets/${var.state_bucket}/objects"
}

resource "google_project_service" "required" {
  for_each = toset([
    "cloudresourcemanager.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "storage.googleapis.com",
    "sts.googleapis.com",
  ])

  project            = var.pipeline_project_id
  service            = each.value
  disable_on_destroy = false
}

# Keyless sign-in, only for this repository's Terraform workflow on main
resource "google_iam_workload_identity_pool" "terraform" {
  project                   = var.pipeline_project_id
  workload_identity_pool_id = "terraform-pipeline"
  display_name              = "Terraform pipeline"

  depends_on = [google_project_service.required]
}

resource "google_iam_workload_identity_pool_provider" "github" {
  project                            = var.pipeline_project_id
  workload_identity_pool_id          = google_iam_workload_identity_pool.terraform.workload_identity_pool_id
  workload_identity_pool_provider_id = "github"
  display_name                       = "GitHub Actions"

  attribute_mapping = {
    "google.subject"  = "assertion.sub"
    "attribute.stage" = "has(assertion.environment) ? assertion.environment : 'plan'"
  }

  attribute_condition = join(" && ", [
    "assertion.repository_id == '${var.github_repository_id}'",
    "assertion.repository_owner_id == '${var.github_owner_id}'",
    "assertion.ref == 'refs/heads/main'",
    "assertion.workflow_ref == '${var.github_workflow_ref}'",
    "assertion.event_name in ['push', 'workflow_dispatch']",
  ])

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}

resource "google_service_account" "planner" {
  project      = var.pipeline_project_id
  account_id   = "terraform-planner"
  display_name = "Terraform pipeline: plan (read only)"
}

resource "google_service_account" "applier" {
  project      = var.pipeline_project_id
  account_id   = "terraform-applier"
  display_name = "Terraform pipeline: apply after approval"
}

resource "google_service_account_iam_member" "planner_sign_in" {
  service_account_id = google_service_account.planner.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.terraform.name}/attribute.stage/plan"
}

# GitHub issues this environment's token only after the required reviewer approves
resource "google_service_account_iam_member" "applier_sign_in" {
  service_account_id = google_service_account.applier.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.terraform.name}/attribute.stage/terraform-apply"
}

resource "google_project_iam_custom_role" "planner" {
  project     = var.target_project_id
  role_id     = "terraformPipelinePlanner"
  title       = "Terraform Pipeline Planner"
  description = "Reads the settings that infra/ manages."
  permissions = local.planner_permissions
}

resource "google_project_iam_custom_role" "applier" {
  project     = var.target_project_id
  role_id     = "terraformPipelineApplier"
  title       = "Terraform Pipeline Applier"
  description = "Makes the changes the Terraform pipeline is allowed to apply."
  permissions = concat(local.planner_permissions, local.applier_permissions)
}

resource "google_project_iam_member" "planner" {
  project = var.target_project_id
  role    = google_project_iam_custom_role.planner.id
  member  = google_service_account.planner.member
}

resource "google_project_iam_member" "applier" {
  project = var.target_project_id
  role    = google_project_iam_custom_role.applier.id
  member  = google_service_account.applier.member
}

# Updating a service requires acting as the account it runs as
resource "google_service_account_iam_member" "applier_acts_as_runtime" {
  for_each = var.runtime_service_accounts

  service_account_id = "projects/${var.target_project_id}/serviceAccounts/${each.value}@${var.target_project_id}.iam.gserviceaccount.com"
  role               = "roles/iam.serviceAccountUser"
  member             = google_service_account.applier.member
}

# State bucket: both read the state, settings and plans
resource "google_storage_bucket_iam_member" "read" {
  for_each = {
    planner = google_service_account.planner.member
    applier = google_service_account.applier.member
  }

  bucket = var.state_bucket
  role   = "roles/storage.objectViewer"
  member = each.value
}

# The planner can add plans but not replace them or touch the state
resource "google_storage_bucket_iam_member" "planner_adds_plans" {
  bucket = var.state_bucket
  role   = "roles/storage.objectCreator"
  member = google_service_account.planner.member

  condition {
    title      = "plans-only"
    expression = "resource.name.startsWith(\"${local.bucket_objects}/plans/\")"
  }
}

resource "google_storage_bucket_iam_member" "applier_adds_logs" {
  bucket = var.state_bucket
  role   = "roles/storage.objectCreator"
  member = google_service_account.applier.member

  condition {
    title      = "logs-only"
    expression = "resource.name.startsWith(\"${local.bucket_objects}/logs/\")"
  }
}

resource "google_storage_bucket_iam_member" "applier_writes_state" {
  bucket = var.state_bucket
  role   = "roles/storage.objectUser"
  member = google_service_account.applier.member

  condition {
    title      = "infra-state-only"
    expression = "resource.name.startsWith(\"${local.bucket_objects}/${var.state_prefix}/\")"
  }
}
