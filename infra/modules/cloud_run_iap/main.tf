terraform {
  required_providers {
    google = {
      source = "hashicorp/google"
    }
    google-beta = {
      source = "hashicorp/google-beta"
    }
  }
}

variable "project_id" {
  type = string
}

variable "project_number" {
  type = string
}

variable "region" {
  type = string
}

variable "domain_name" {
  type = string
}

variable "dns_zone_name" {
  type    = string
  default = ""
}

variable "showcase_domain" {
  type    = string
  default = ""
}

variable "showcase_cname_target" {
  type    = string
  default = "diegoopslabs.github.io"
}

variable "openai_studio_domain" {
  type    = string
  default = ""
}

variable "openai_studio_dns_zone" {
  type    = string
  default = ""
}

variable "openai_studio_image" {
  type    = string
  default = ""
}

variable "shared_sites" {
  description = "Other sites on this load balancer, each with a domain and a backend service from the same organization. The backend's own project handles sign-in."
  type = map(object({
    domain          = string
    backend_service = string
  }))
  default = {}
}

variable "industrial_dashboards_domain" {
  type    = string
  default = ""
}

variable "industrial_dashboards_dns_zone" {
  type    = string
  default = ""
}

variable "industrial_dashboards_image" {
  type    = string
  default = ""
}

variable "industrial_dashboards_drive_file_id" {
  type    = string
  default = ""
}

variable "industrial_dashboards_members" {
  type    = list(string)
  default = []
}

variable "github_org" {
  type = string
}

variable "portal_image" {
  type = string
}

variable "agents_image" {
  type = string
}

variable "github_token_secret_id" {
  type = string
}

variable "iap_authorized_members" {
  type    = list(string)
  default = []
}

variable "iap_oauth_client_id" {
  type    = string
  default = ""
}

variable "iap_oauth_client_secret" {
  type      = string
  sensitive = true
  default   = ""
}

# Provision the Google-managed IAP service identity so it can invoke the private Cloud Run portal
resource "google_project_service_identity" "iap" {
  provider = google-beta
  project  = var.project_id
  service  = "iap.googleapis.com"
}

# Artifact Registry repository for Portal and ADK Agent images
resource "google_artifact_registry_repository" "radar" {
  project       = var.project_id
  location      = var.region
  repository_id = "gcp-ai-radar"
  description   = "Container images for GCP AI Radar Portal and ADK Agents."
  format        = "DOCKER"
}

# Runtime Service Accounts
resource "google_service_account" "portal" {
  project      = var.project_id
  account_id   = "ai-radar-portal"
  display_name = "GCP AI Radar Portal Runtime SA"
}

resource "google_service_account" "agents" {
  project      = var.project_id
  account_id   = "ai-radar-agents"
  display_name = "GCP AI Radar ADK Agents Runtime SA"
}

resource "google_project_iam_member" "portal_firestore" {
  project = var.project_id
  role    = "roles/datastore.user"
  member  = "serviceAccount:${google_service_account.portal.email}"
}

resource "google_secret_manager_secret_iam_member" "portal_github_token" {
  project   = var.project_id
  secret_id = var.github_token_secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.portal.email}"
}

locals {
  agent_roles = toset([
    "roles/aiplatform.user",
    "roles/datastore.user",
  ])
}

resource "google_project_iam_member" "agents_roles" {
  for_each = local.agent_roles

  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.agents.email}"
}

# Cloud Run Service: Next.js Portal (ingress restricted strictly to Load Balancer + IAP)
resource "google_cloud_run_v2_service" "portal" {
  project             = var.project_id
  location            = var.region
  name                = "gcp-ai-radar-portal"
  ingress             = "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER"
  deletion_protection = false

  template {
    service_account = google_service_account.portal.email

    scaling {
      min_instance_count = 0
      max_instance_count = 5
    }

    containers {
      image = var.portal_image

      ports {
        container_port = 8080
      }

      env {
        name  = "GOOGLE_CLOUD_PROJECT"
        value = var.project_id
      }

      env {
        name  = "FIRESTORE_ENABLED"
        value = "true"
      }

      env {
        name  = "FIRESTORE_COLLECTION"
        value = "radar_cards"
      }

      env {
        name  = "GITHUB_OWNER"
        value = var.github_org
      }

      env {
        name  = "IAP_AUDIENCE"
        value = "/projects/${var.project_number}/global/backendServices/${google_compute_backend_service.portal.generated_id}"
      }

      env {
        name = "GITHUB_TOKEN"
        value_source {
          secret_key_ref {
            secret  = var.github_token_secret_id
            version = "latest"
          }
        }
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
      }
    }
  }

  depends_on = [
    google_secret_manager_secret_iam_member.portal_github_token,
  ]

  lifecycle {
    ignore_changes = [
      template[0].containers[0].image,
      scaling,
    ]
  }
}

# Allow the IAP service agent to invoke the private Cloud Run portal behind the Load Balancer
resource "google_cloud_run_v2_service_iam_member" "iap_invokes_portal" {
  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.portal.name
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_project_service_identity.iap.email}"
}

# Cloud Run Service: Python ADK Agents Worker (IAM-authenticated, invoked only via Pub/Sub OIDC push)
resource "google_cloud_run_v2_service" "agents" {
  project             = var.project_id
  location            = var.region
  name                = "gcp-ai-radar-agents"
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = false

  template {
    service_account = google_service_account.agents.email
    timeout         = "300s"

    scaling {
      min_instance_count = 0
      max_instance_count = 3
    }

    containers {
      image = var.agents_image

      ports {
        container_port = 8080
      }

      env {
        name  = "GOOGLE_CLOUD_PROJECT"
        value = var.project_id
      }

      env {
        name  = "GOOGLE_CLOUD_LOCATION"
        value = var.region
      }

      env {
        name  = "GOOGLE_GENAI_USE_VERTEXAI"
        value = "TRUE"
      }

      env {
        name  = "FIRESTORE_COLLECTION"
        value = "radar_cards"
      }

      env {
        name  = "DRY_RUN"
        value = "false"
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "1Gi"
        }
      }
    }
  }

  lifecycle {
    ignore_changes = [
      scaling,
    ]
  }
}

# External HTTPS Load Balancer + Identity-Aware Proxy (IAP) fronting the Portal
resource "google_compute_global_address" "portal" {
  project = var.project_id
  name    = "gcp-ai-radar-portal-ip"
}

resource "google_dns_record_set" "portal_a" {
  count = var.dns_zone_name != "" ? 1 : 0

  project      = var.project_id
  managed_zone = var.dns_zone_name
  name         = "${trimsuffix(var.domain_name, ".")}."
  type         = "A"
  ttl          = 300
  rrdatas      = [google_compute_global_address.portal.address]
}

resource "google_dns_record_set" "showcase_cname" {
  count = var.dns_zone_name != "" && var.showcase_domain != "" ? 1 : 0

  project      = var.project_id
  managed_zone = var.dns_zone_name
  name         = "${trimsuffix(var.showcase_domain, ".")}."
  type         = "CNAME"
  ttl          = 300
  rrdatas      = ["${trimsuffix(var.showcase_cname_target, ".")}."]
}

resource "google_compute_region_network_endpoint_group" "portal_neg" {
  project               = var.project_id
  name                  = "gcp-ai-radar-portal-neg"
  region                = var.region
  network_endpoint_type = "SERVERLESS"

  cloud_run {
    service = "gcp-ai-radar-portal"
  }
}

resource "google_compute_backend_service" "portal" {
  project               = var.project_id
  name                  = "gcp-ai-radar-portal-backend"
  protocol              = "HTTP"
  load_balancing_scheme = "EXTERNAL_MANAGED"

  backend {
    group = google_compute_region_network_endpoint_group.portal_neg.id
  }

  iap {
    enabled              = true
    oauth2_client_id     = var.iap_oauth_client_id != "" ? var.iap_oauth_client_id : null
    oauth2_client_secret = var.iap_oauth_client_secret != "" ? var.iap_oauth_client_secret : null
  }
}

resource "google_iap_web_backend_service_iam_member" "authorized_users" {
  for_each = toset(var.iap_authorized_members)

  project             = var.project_id
  web_backend_service = google_compute_backend_service.portal.name
  role                = "roles/iap.httpsResourceAccessor"
  member              = each.value
}

resource "google_compute_url_map" "portal" {
  project         = var.project_id
  name            = "gcp-ai-radar-portal-urlmap"
  default_service = google_compute_backend_service.portal.id

  dynamic "host_rule" {
    for_each = var.openai_studio_domain != "" ? [1] : []
    content {
      hosts        = [var.openai_studio_domain]
      path_matcher = "openai-studio"
    }
  }

  dynamic "path_matcher" {
    for_each = var.openai_studio_domain != "" ? [1] : []
    content {
      name            = "openai-studio"
      default_service = google_compute_backend_service.openai_studio[0].id
    }
  }

  dynamic "host_rule" {
    for_each = var.shared_sites
    content {
      hosts        = [host_rule.value.domain]
      path_matcher = host_rule.key
    }
  }

  dynamic "path_matcher" {
    for_each = var.shared_sites
    content {
      name            = path_matcher.key
      default_service = path_matcher.value.backend_service
    }
  }

  dynamic "host_rule" {
    for_each = local.enable_industrial_dashboards ? [1] : []
    content {
      hosts        = [var.industrial_dashboards_domain]
      path_matcher = "industrial-dashboards"
    }
  }

  dynamic "path_matcher" {
    for_each = local.enable_industrial_dashboards ? [1] : []
    content {
      name            = "industrial-dashboards"
      default_service = google_compute_backend_service.industrial_dashboards[0].id
    }
  }
}

resource "google_compute_managed_ssl_certificate" "shared_site" {
  for_each = var.shared_sites

  project = var.project_id
  name    = "${each.key}-cert"

  managed {
    domains = [each.value.domain]
  }
}

resource "google_compute_managed_ssl_certificate" "portal" {
  project = var.project_id
  name    = "gcp-ai-radar-portal-cert"

  managed {
    domains = [var.domain_name]
  }
}

resource "google_compute_target_https_proxy" "portal" {
  project = var.project_id
  name    = "gcp-ai-radar-portal-https-proxy"
  url_map = google_compute_url_map.portal.id
  ssl_certificates = concat(
    compact([
      google_compute_managed_ssl_certificate.portal.id,
      var.openai_studio_domain != "" ? google_compute_managed_ssl_certificate.openai_studio[0].id : "",
    ]),
    [for cert in google_compute_managed_ssl_certificate.shared_site : cert.id],
    google_compute_managed_ssl_certificate.industrial_dashboards[*].id,
  )
}

resource "google_compute_global_forwarding_rule" "portal_https" {
  project               = var.project_id
  name                  = "gcp-ai-radar-portal-https-rule"
  ip_protocol           = "TCP"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  port_range            = "443"
  target                = google_compute_target_https_proxy.portal.id
  ip_address            = google_compute_global_address.portal.id
}

# HTTP -> HTTPS permanent redirect on port 80
resource "google_compute_url_map" "portal_http_redirect" {
  project = var.project_id
  name    = "gcp-ai-radar-portal-http-redirect"

  default_url_redirect {
    https_redirect         = true
    redirect_response_code = "MOVED_PERMANENTLY_DEFAULT"
    strip_query            = false
  }
}

resource "google_compute_target_http_proxy" "portal_http" {
  project = var.project_id
  name    = "gcp-ai-radar-portal-http-proxy"
  url_map = google_compute_url_map.portal_http_redirect.id
}

resource "google_compute_global_forwarding_rule" "portal_http" {
  project               = var.project_id
  name                  = "gcp-ai-radar-portal-http-rule"
  ip_protocol           = "TCP"
  load_balancing_scheme = "EXTERNAL_MANAGED"
  port_range            = "80"
  target                = google_compute_target_http_proxy.portal_http.id
  ip_address            = google_compute_global_address.portal.id
}

# Optional: OpenAI Architecture Studio sharing the External HTTPS Load Balancer + IAP
locals {
  enable_openai_studio = var.openai_studio_domain != "" && var.openai_studio_image != ""
}

resource "google_secret_manager_secret" "openai_api_key" {
  count = local.enable_openai_studio ? 1 : 0

  project   = var.project_id
  secret_id = "ki-studio-openai-api-key"

  replication {
    auto {}
  }

  labels = {
    app = "openai-architecture-studio"
  }
}

resource "google_service_account" "openai_studio" {
  count = local.enable_openai_studio ? 1 : 0

  project      = var.project_id
  account_id   = "openai-studio-runtime"
  display_name = "OpenAI Architecture Studio Runtime SA"
}

resource "google_secret_manager_secret_iam_member" "openai_studio_key" {
  count = local.enable_openai_studio ? 1 : 0

  project   = var.project_id
  secret_id = google_secret_manager_secret.openai_api_key[0].secret_id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.openai_studio[0].email}"
}

resource "google_compute_region_network_endpoint_group" "openai_studio_neg" {
  count = local.enable_openai_studio ? 1 : 0

  project               = var.project_id
  name                  = "openai-studio-neg"
  region                = var.region
  network_endpoint_type = "SERVERLESS"

  cloud_run {
    service = "openai-architecture-studio"
  }
}

resource "google_compute_backend_service" "openai_studio" {
  count = local.enable_openai_studio ? 1 : 0

  project               = var.project_id
  name                  = "openai-studio-backend"
  protocol              = "HTTP"
  load_balancing_scheme = "EXTERNAL_MANAGED"

  backend {
    group = google_compute_region_network_endpoint_group.openai_studio_neg[0].id
  }

  iap {
    enabled              = true
    oauth2_client_id     = var.iap_oauth_client_id != "" ? var.iap_oauth_client_id : null
    oauth2_client_secret = var.iap_oauth_client_secret != "" ? var.iap_oauth_client_secret : null
  }
}

resource "google_iap_web_backend_service_iam_member" "openai_studio_authorized" {
  for_each = local.enable_openai_studio ? toset(var.iap_authorized_members) : toset([])

  project             = var.project_id
  web_backend_service = google_compute_backend_service.openai_studio[0].name
  role                = "roles/iap.httpsResourceAccessor"
  member              = each.value
}

resource "google_compute_managed_ssl_certificate" "openai_studio" {
  count = local.enable_openai_studio ? 1 : 0

  project = var.project_id
  name    = "openai-studio-cert"

  managed {
    domains = [var.openai_studio_domain]
  }
}

resource "google_dns_record_set" "openai_studio_a" {
  count = local.enable_openai_studio && var.openai_studio_dns_zone != "" ? 1 : 0

  project      = var.project_id
  managed_zone = var.openai_studio_dns_zone
  name         = "${trimsuffix(var.openai_studio_domain, ".")}."
  type         = "A"
  ttl          = 300
  rrdatas      = [google_compute_global_address.portal.address]
}

resource "google_cloud_run_v2_service" "openai_studio" {
  count = local.enable_openai_studio ? 1 : 0

  project             = var.project_id
  location            = var.region
  name                = "openai-architecture-studio"
  ingress             = "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER"
  deletion_protection = false

  template {
    service_account = google_service_account.openai_studio[0].email

    scaling {
      min_instance_count = 0
      max_instance_count = 3
    }

    containers {
      image = var.openai_studio_image

      ports {
        container_port = 8080
      }

      env {
        name  = "IAP_ENABLED"
        value = "true"
      }

      env {
        name  = "ALLOWED_HOST"
        value = var.openai_studio_domain
      }

      env {
        name  = "IAP_AUDIENCE"
        value = "/projects/${var.project_number}/global/backendServices/${google_compute_backend_service.openai_studio[0].generated_id}"
      }

      env {
        name = "OPENAI_API_KEY"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.openai_api_key[0].secret_id
            version = "latest"
          }
        }
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
      }
    }
  }

  depends_on = [
    google_secret_manager_secret_iam_member.openai_studio_key,
  ]

  lifecycle {
    ignore_changes = [
      template[0].containers[0].image,
      scaling,
      client,
      client_version,
      template[0].labels["commit-sha"],
      template[0].labels["managed-by"],
      template[0].labels["goog-terraform-provisioned"],
    ]
  }
}

resource "google_cloud_run_v2_service_iam_member" "iap_invokes_openai_studio" {
  count = local.enable_openai_studio ? 1 : 0

  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.openai_studio[0].name
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_project_service_identity.iap.email}"
}

# Optional: Industrial Dashboards sharing the External HTTPS Load Balancer + IAP
locals {
  enable_industrial_dashboards = var.industrial_dashboards_domain != "" && var.industrial_dashboards_image != ""
}

# Runtime identity with no project roles; it reads only the Drive file shared with it
resource "google_service_account" "industrial_dashboards" {
  count = local.enable_industrial_dashboards ? 1 : 0

  project      = var.project_id
  account_id   = "industrial-dashboards"
  display_name = "Industrial Dashboards Runtime SA"
}

resource "google_compute_region_network_endpoint_group" "industrial_dashboards_neg" {
  count = local.enable_industrial_dashboards ? 1 : 0

  project               = var.project_id
  name                  = "industrial-dashboards-neg"
  region                = var.region
  network_endpoint_type = "SERVERLESS"

  cloud_run {
    service = "industrial-dashboards"
  }
}

resource "google_compute_backend_service" "industrial_dashboards" {
  count = local.enable_industrial_dashboards ? 1 : 0

  project               = var.project_id
  name                  = "industrial-dashboards-backend"
  protocol              = "HTTP"
  load_balancing_scheme = "EXTERNAL_MANAGED"

  backend {
    group = google_compute_region_network_endpoint_group.industrial_dashboards_neg[0].id
  }

  iap {
    enabled              = true
    oauth2_client_id     = var.iap_oauth_client_id != "" ? var.iap_oauth_client_id : null
    oauth2_client_secret = var.iap_oauth_client_secret != "" ? var.iap_oauth_client_secret : null
  }

  # A sign-in client for this site alone is set outside Terraform
  lifecycle {
    ignore_changes = [
      iap[0].oauth2_client_id,
      iap[0].oauth2_client_secret,
    ]
  }
}

resource "google_iap_web_backend_service_iam_member" "industrial_dashboards_authorized" {
  for_each = local.enable_industrial_dashboards ? toset(var.industrial_dashboards_members) : toset([])

  project             = var.project_id
  web_backend_service = google_compute_backend_service.industrial_dashboards[0].name
  role                = "roles/iap.httpsResourceAccessor"
  member              = each.value
}

resource "google_compute_managed_ssl_certificate" "industrial_dashboards" {
  count = local.enable_industrial_dashboards ? 1 : 0

  project = var.project_id
  name    = "industrial-dashboards-cert"

  managed {
    domains = [var.industrial_dashboards_domain]
  }
}

resource "google_dns_record_set" "industrial_dashboards_a" {
  count = local.enable_industrial_dashboards && var.industrial_dashboards_dns_zone != "" ? 1 : 0

  project      = var.project_id
  managed_zone = var.industrial_dashboards_dns_zone
  name         = "${trimsuffix(var.industrial_dashboards_domain, ".")}."
  type         = "A"
  ttl          = 300
  rrdatas      = [google_compute_global_address.portal.address]
}

resource "google_cloud_run_v2_service" "industrial_dashboards" {
  count = local.enable_industrial_dashboards ? 1 : 0

  project             = var.project_id
  location            = var.region
  name                = "industrial-dashboards"
  ingress             = "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER"
  deletion_protection = false

  template {
    service_account = google_service_account.industrial_dashboards[0].email

    scaling {
      min_instance_count = 0
      max_instance_count = 2
    }

    containers {
      image = var.industrial_dashboards_image

      ports {
        container_port = 8080
      }

      env {
        name  = "DRIVE_FILE_ID"
        value = var.industrial_dashboards_drive_file_id
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
      }
    }
  }

  lifecycle {
    ignore_changes = [
      scaling,
      # The dashboard's own GitHub workflow deploys new images
      template[0].containers[0].image,
      client,
      client_version,
    ]
  }
}

resource "google_cloud_run_v2_service_iam_member" "iap_invokes_industrial_dashboards" {
  count = local.enable_industrial_dashboards ? 1 : 0

  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.industrial_dashboards[0].name
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_project_service_identity.iap.email}"
}

output "lb_ip_address" {
  value = google_compute_global_address.portal.address
}

output "portal_service_uri" {
  value = google_cloud_run_v2_service.portal.uri
}

output "agents_service_name" {
  value = google_cloud_run_v2_service.agents.name
}

output "agents_service_uri" {
  value = google_cloud_run_v2_service.agents.uri
}

output "artifact_registry_repository" {
  value = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.radar.repository_id}"
}

output "iap_audience" {
  value = "/projects/${var.project_number}/global/backendServices/${google_compute_backend_service.portal.generated_id}"
}

output "openai_studio_service_uri" {
  value = local.enable_openai_studio ? google_cloud_run_v2_service.openai_studio[0].uri : ""
}

output "openai_studio_iap_audience" {
  value = local.enable_openai_studio ? "/projects/${var.project_number}/global/backendServices/${google_compute_backend_service.openai_studio[0].generated_id}" : ""
}

output "industrial_dashboards_service_account" {
  value = local.enable_industrial_dashboards ? google_service_account.industrial_dashboards[0].email : ""
}
