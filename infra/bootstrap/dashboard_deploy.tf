# Keyless deploys for the dashboard's own repository. It can push images to one
# registry, update one Cloud Run service and optionally one job, and nothing else.

locals {
  dashboard      = var.dashboard_deploy == null ? {} : { this = var.dashboard_deploy }
  dashboard_feed = { for key, value in local.dashboard : key => value if value.feed_job != null && value.feed_service_account != null }
}

resource "google_iam_workload_identity_pool" "dashboard" {
  for_each = local.dashboard

  project                   = var.pipeline_project_id
  workload_identity_pool_id = "dashboard-deploy"
  display_name              = "Dashboard deploys"

  depends_on = [google_project_service.required]
}

resource "google_iam_workload_identity_pool_provider" "dashboard" {
  for_each = local.dashboard

  project                            = var.pipeline_project_id
  workload_identity_pool_id          = google_iam_workload_identity_pool.dashboard[each.key].workload_identity_pool_id
  workload_identity_pool_provider_id = "github"
  display_name                       = "GitHub Actions"

  attribute_mapping = {
    "google.subject"          = "assertion.sub"
    "attribute.repository_id" = "assertion.repository_id"
  }

  attribute_condition = join(" && ", [
    "assertion.repository_id == '${each.value.github_repository_id}'",
    "assertion.repository_owner_id == '${var.github_owner_id}'",
    "assertion.ref == 'refs/heads/main'",
    "assertion.workflow_ref == '${each.value.github_workflow_ref}'",
    "assertion.event_name in ['push', 'workflow_dispatch']",
  ])

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}

resource "google_service_account" "dashboard_deployer" {
  for_each = local.dashboard

  project      = var.pipeline_project_id
  account_id   = "dashboard-deployer"
  display_name = "Dashboard deploys from GitHub"

  depends_on = [google_project_service.required]
}

resource "google_service_account_iam_member" "dashboard_sign_in" {
  for_each = local.dashboard

  service_account_id = google_service_account.dashboard_deployer[each.key].name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.dashboard[each.key].name}/attribute.repository_id/${each.value.github_repository_id}"
}

# Separate from the shared registry, so a deploy cannot overwrite another site's images
resource "google_artifact_registry_repository" "dashboard" {
  for_each = local.dashboard

  project       = var.target_project_id
  location      = each.value.region
  repository_id = each.value.service
  format        = "DOCKER"
  description   = "Images deployed by the dashboard's GitHub workflow."
}

resource "google_artifact_registry_repository_iam_member" "dashboard_pushes" {
  for_each = local.dashboard

  project    = var.target_project_id
  location   = google_artifact_registry_repository.dashboard[each.key].location
  repository = google_artifact_registry_repository.dashboard[each.key].name
  role       = "roles/artifactregistry.writer"
  member     = google_service_account.dashboard_deployer[each.key].member
}

resource "google_project_iam_custom_role" "dashboard_deployer" {
  for_each = local.dashboard

  project     = var.target_project_id
  role_id     = "dashboardDeployer"
  title       = "Dashboard Deployer"
  description = "Updates an existing Cloud Run service. Granted on one service only."
  permissions = [
    "run.services.get",
    "run.services.update",
  ]
}

resource "google_cloud_run_v2_service_iam_member" "dashboard_deploys" {
  for_each = local.dashboard

  project  = var.target_project_id
  location = each.value.region
  name     = each.value.service
  role     = google_project_iam_custom_role.dashboard_deployer[each.key].id
  member   = google_service_account.dashboard_deployer[each.key].member
}

resource "google_service_account_iam_member" "dashboard_acts_as_runtime" {
  for_each = local.dashboard

  service_account_id = "projects/${var.target_project_id}/serviceAccounts/${each.value.runtime_service_account}@${var.target_project_id}.iam.gserviceaccount.com"
  role               = "roles/iam.serviceAccountUser"
  member             = google_service_account.dashboard_deployer[each.key].member
}

# The scheduled job runs the same image as the service
resource "google_project_iam_custom_role" "dashboard_job_deployer" {
  for_each = local.dashboard_feed

  project     = var.target_project_id
  role_id     = "dashboardJobDeployer"
  title       = "Dashboard Job Deployer"
  description = "Updates an existing Cloud Run job. Granted on one job only."
  permissions = [
    "run.jobs.get",
    "run.jobs.update",
  ]
}

resource "google_cloud_run_v2_job_iam_member" "dashboard_deploys_job" {
  for_each = local.dashboard_feed

  project  = var.target_project_id
  location = each.value.region
  name     = each.value.feed_job
  role     = google_project_iam_custom_role.dashboard_job_deployer[each.key].id
  member   = google_service_account.dashboard_deployer[each.key].member
}

resource "google_service_account_iam_member" "dashboard_acts_as_feed" {
  for_each = local.dashboard_feed

  service_account_id = "projects/${var.target_project_id}/serviceAccounts/${each.value.feed_service_account}@${var.target_project_id}.iam.gserviceaccount.com"
  role               = "roles/iam.serviceAccountUser"
  member             = google_service_account.dashboard_deployer[each.key].member
}
