output "portal_lb_ip_address" {
  description = "Global static IP address for the IAP-protected portal load balancer (point DNS A record here)."
  value       = module.cloud_run_iap.lb_ip_address
}

output "portal_service_uri" {
  description = "Cloud Run URI for the portal service."
  value       = module.cloud_run_iap.portal_service_uri
}

output "agents_service_uri" {
  description = "Cloud Run URI for the ADK agents worker service."
  value       = module.cloud_run_iap.agents_service_uri
}

output "artifact_registry_repository" {
  description = "Artifact Registry Docker repository path."
  value       = module.cloud_run_iap.artifact_registry_repository
}

output "iap_audience" {
  description = "Expected IAP JWT audience string for X-Goog-IAP-JWT-Assertion validation."
  value       = module.cloud_run_iap.iap_audience
}

output "wif_provider_name" {
  description = "Workload Identity Provider resource name for GitHub Actions OIDC."
  value       = module.wif.workload_identity_provider_name
}

output "github_deployer_service_account" {
  description = "Service Account email impersonated by GitHub Actions via WIF."
  value       = module.wif.deployer_service_account_email
}

output "curation_pubsub_topic" {
  description = "Pub/Sub topic receiving Cloud Scheduler curation triggers."
  value       = module.pubsub_scheduler.topic_id
}

output "openai_studio_service_uri" {
  description = "Cloud Run URI for the OpenAI Architecture Studio service (when enabled)."
  value       = module.cloud_run_iap.openai_studio_service_uri
}

output "openai_studio_iap_audience" {
  description = "Expected IAP JWT audience for openai.kubedog.dev (when enabled)."
  value       = module.cloud_run_iap.openai_studio_iap_audience
}

output "industrial_dashboards_service_account" {
  description = "Runtime service account for Industrial Dashboards (share the Drive workbook with it)."
  value       = module.cloud_run_iap.industrial_dashboards_service_account
}

output "industrial_dashboards_feed_service_account" {
  description = "Share the Industrial Dashboards workbook with this account as an editor."
  value       = module.cloud_run_iap.industrial_dashboards_feed_service_account
}
