variable "project_id" {
  description = "Target Google Cloud project ID."
  type        = string
}

variable "project_number" {
  description = "Google Cloud project number used to construct the IAP JWT audience."
  type        = string
}

variable "region" {
  description = "Primary Google Cloud region for Cloud Run, Artifact Registry, and Scheduler."
  type        = string
  default     = "us-central1"
}

variable "firestore_location" {
  description = "Firestore Native database location (e.g., nam5 or us-central1)."
  type        = string
  default     = "nam5"
}

variable "domain_name" {
  description = "Custom HTTPS domain fronting the IAP-protected portal load balancer."
  type        = string
}

variable "dns_zone_name" {
  description = "Optional Cloud DNS managed zone name in which to create an A record for domain_name."
  type        = string
  default     = ""
}

variable "showcase_domain" {
  description = "Optional subdomain for the public GitHub Pages showcase (creates a CNAME in dns_zone_name)."
  type        = string
  default     = ""
}

variable "showcase_cname_target" {
  description = "Target hostname for the showcase CNAME record (e.g., diegoopslabs.github.io)."
  type        = string
  default     = "diegoopslabs.github.io"
}

variable "openai_studio_domain" {
  description = "Optional custom HTTPS domain for the OpenAI Architecture Studio sharing the HTTPS Load Balancer."
  type        = string
  default     = ""
}

variable "openai_studio_dns_zone" {
  description = "Optional Cloud DNS managed zone name for openai_studio_domain."
  type        = string
  default     = ""
}

variable "openai_studio_image" {
  description = "Optional container image URI for the OpenAI Architecture Studio Cloud Run service."
  type        = string
  default     = ""
}

variable "github_org" {
  description = "GitHub organization or owner allowed to authenticate via Workload Identity Federation."
  type        = string
  default     = "diegoopslabs"
}

variable "github_repo" {
  description = "Primary GitHub repository name (without owner prefix)."
  type        = string
  default     = "gcp-ai-radar"
}

variable "portal_image" {
  description = "Container image URI for the Next.js portal Cloud Run service."
  type        = string
  default     = "us-docker.pkg.dev/cloudrun/container/hello"
}

variable "agents_image" {
  description = "Container image URI for the Python ADK agents worker Cloud Run service."
  type        = string
  default     = "us-docker.pkg.dev/cloudrun/container/hello"
}

variable "iap_authorized_members" {
  description = "IAM principals authorized to access the IAP-protected portal (e.g., user:alice@example.com)."
  type        = list(string)
  default     = []
}

variable "iap_oauth_client_id" {
  description = "OAuth 2.0 client ID for Identity-Aware Proxy (leave empty to use IAP-managed OAuth when supported)."
  type        = string
  default     = ""
}

variable "iap_oauth_client_secret" {
  description = "OAuth 2.0 client secret for Identity-Aware Proxy."
  type        = string
  sensitive   = true
  default     = ""
}

variable "scheduler_cron" {
  description = "Cron schedule for triggering the ADK Scout -> Architect curation pipeline."
  type        = string
  default     = "0 7 * * *"
}

variable "scheduler_time_zone" {
  description = "IANA time zone for Cloud Scheduler."
  type        = string
  default     = "America/New_York"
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
  description = "Optional custom HTTPS domain for Industrial Dashboards sharing the HTTPS Load Balancer."
  type        = string
  default     = ""
}

variable "industrial_dashboards_dns_zone" {
  description = "Optional Cloud DNS managed zone name for industrial_dashboards_domain."
  type        = string
  default     = ""
}

variable "industrial_dashboards_image" {
  description = "Optional container image URI for the Industrial Dashboards Cloud Run service."
  type        = string
  default     = ""
}

variable "industrial_dashboards_drive_file_id" {
  description = "Google Drive file ID of the workbook Industrial Dashboards reads. Share the file with the runtime service account."
  type        = string
  default     = ""
}

variable "industrial_dashboards_members" {
  description = "IAM principals authorized to access Industrial Dashboards through IAP."
  type        = list(string)
  default     = []
}

variable "industrial_dashboards_feed" {
  description = "Optional scheduled job that adds new readings to the Industrial Dashboards workbook. Share the file with its service account as an editor. It starts paused unless paused is false."
  type = object({
    schedule  = string
    time_zone = string
    paused    = optional(bool, true)
  })
  default = null
}
