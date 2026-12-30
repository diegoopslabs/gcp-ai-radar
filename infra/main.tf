locals {
  required_apis = toset([
    "aiplatform.googleapis.com",
    "artifactregistry.googleapis.com",
    "cloudbuild.googleapis.com",
    "cloudscheduler.googleapis.com",
    "compute.googleapis.com",
    "dns.googleapis.com",
    "drive.googleapis.com",
    "firestore.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "iap.googleapis.com",
    "pubsub.googleapis.com",
    "run.googleapis.com",
    "secretmanager.googleapis.com",
  ])
}

resource "google_project_service" "required" {
  for_each = local.required_apis

  project            = var.project_id
  service            = each.value
  disable_on_destroy = false
}

module "wif" {
  source = "./modules/wif"

  project_id  = var.project_id
  github_org  = var.github_org
  github_repo = var.github_repo

  depends_on = [google_project_service.required]
}

module "firestore" {
  source = "./modules/firestore"

  project_id  = var.project_id
  location_id = var.firestore_location

  depends_on = [google_project_service.required]
}

module "secrets" {
  source = "./modules/secrets"

  project_id          = var.project_id
  github_token_secret = "gcp-ai-radar-github-token"

  depends_on = [google_project_service.required]
}

module "cloud_run_iap" {
  source = "./modules/cloud_run_iap"

  project_id                          = var.project_id
  project_number                      = var.project_number
  region                              = var.region
  domain_name                         = var.domain_name
  dns_zone_name                       = var.dns_zone_name
  showcase_domain                     = var.showcase_domain
  showcase_cname_target               = var.showcase_cname_target
  openai_studio_domain                = var.openai_studio_domain
  openai_studio_dns_zone              = var.openai_studio_dns_zone
  openai_studio_image                 = var.openai_studio_image
  shared_sites                        = var.shared_sites
  industrial_dashboards_domain        = var.industrial_dashboards_domain
  industrial_dashboards_dns_zone      = var.industrial_dashboards_dns_zone
  industrial_dashboards_image         = var.industrial_dashboards_image
  industrial_dashboards_drive_file_id = var.industrial_dashboards_drive_file_id
  industrial_dashboards_members       = var.industrial_dashboards_members
  industrial_dashboards_feed          = var.industrial_dashboards_feed
  github_org                          = var.github_org
  portal_image                        = var.portal_image
  agents_image                        = var.agents_image
  github_token_secret_id              = module.secrets.github_token_secret_id
  iap_authorized_members              = var.iap_authorized_members
  iap_oauth_client_id                 = var.iap_oauth_client_id
  iap_oauth_client_secret             = var.iap_oauth_client_secret

  depends_on = [
    google_project_service.required,
    module.firestore,
    module.secrets,
  ]
}

module "pubsub_scheduler" {
  source = "./modules/pubsub_scheduler"

  project_id          = var.project_id
  region              = var.region
  agents_service_name = module.cloud_run_iap.agents_service_name
  agents_service_uri  = module.cloud_run_iap.agents_service_uri
  scheduler_cron      = var.scheduler_cron
  scheduler_time_zone = var.scheduler_time_zone

  depends_on = [
    google_project_service.required,
    module.cloud_run_iap,
  ]
}
