variable "project_id" {
  type = string
}

variable "region" {
  type = string
}

variable "agents_service_name" {
  type = string
}

variable "agents_service_uri" {
  type = string
}

variable "scheduler_cron" {
  type    = string
  default = "0 7 * * *"
}

variable "scheduler_time_zone" {
  type    = string
  default = "America/New_York"
}

resource "google_pubsub_topic" "curation_triggers" {
  project = var.project_id
  name    = "gcp-ai-radar-curation-triggers"
}

resource "google_pubsub_topic" "curation_dlq" {
  project = var.project_id
  name    = "gcp-ai-radar-curation-dlq"
}

resource "google_service_account" "pubsub_push_invoker" {
  project      = var.project_id
  account_id   = "ai-radar-pubsub-push"
  display_name = "GCP AI Radar Pub/Sub Push Invoker SA"
}

resource "google_cloud_run_v2_service_iam_member" "pubsub_invokes_agents" {
  project  = var.project_id
  location = var.region
  name     = var.agents_service_name
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_service_account.pubsub_push_invoker.email}"
}

resource "google_pubsub_subscription" "agents_push" {
  project = var.project_id
  name    = "gcp-ai-radar-agents-push"
  topic   = google_pubsub_topic.curation_triggers.id

  ack_deadline_seconds = 300

  push_config {
    push_endpoint = "${var.agents_service_uri}/pubsub/trigger"

    oidc_token {
      service_account_email = google_service_account.pubsub_push_invoker.email
      audience              = var.agents_service_uri
    }
  }

  dead_letter_policy {
    dead_letter_topic     = google_pubsub_topic.curation_dlq.id
    max_delivery_attempts = 5
  }

  retry_policy {
    minimum_backoff = "30s"
    maximum_backoff = "600s"
  }

  depends_on = [google_cloud_run_v2_service_iam_member.pubsub_invokes_agents]
}

resource "google_cloud_scheduler_job" "daily_curation" {
  project     = var.project_id
  region      = var.region
  name        = "gcp-ai-radar-daily-curation"
  description = "Triggers the Scout -> Architect ADK pipeline via Pub/Sub."
  schedule    = var.scheduler_cron
  time_zone   = var.scheduler_time_zone

  pubsub_target {
    topic_name = google_pubsub_topic.curation_triggers.id
    data       = base64encode(jsonencode({ source = "cloud-scheduler" }))
  }
}

output "topic_id" {
  value = google_pubsub_topic.curation_triggers.id
}
