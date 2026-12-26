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
}

resource "google_compute_managed_ssl_certificate" "portal" {
  project = var.project_id
  name    = "gcp-ai-radar-portal-cert"

  managed {
    domains = [var.domain_name]
  }
}

resource "google_compute_target_https_proxy" "portal" {
  project          = var.project_id
  name             = "gcp-ai-radar-portal-https-proxy"
  url_map          = google_compute_url_map.portal.id
  ssl_certificates = [google_compute_managed_ssl_certificate.portal.id]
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
