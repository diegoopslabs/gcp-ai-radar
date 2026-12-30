# Optional: a scheduled job that adds new readings to the Industrial Dashboards workbook

variable "industrial_dashboards_feed" {
  type = object({
    schedule  = string
    time_zone = string
    paused    = optional(bool, true)
  })
  default = null
}

locals {
  feed = local.enable_industrial_dashboards && var.industrial_dashboards_feed != null ? { this = var.industrial_dashboards_feed } : {}
}

# No project roles. It can edit only the Drive file shared with it.
# The site keeps its own account, which only reads.
resource "google_service_account" "industrial_dashboards_feed" {
  for_each = local.feed

  project      = var.project_id
  account_id   = "industrial-dashboards-feed"
  display_name = "Industrial Dashboards feed job"
}

resource "google_cloud_run_v2_job" "industrial_dashboards_feed" {
  for_each = local.feed

  project             = var.project_id
  location            = var.region
  name                = "industrial-dashboards-feed"
  deletion_protection = false

  template {
    task_count  = 1
    parallelism = 1

    template {
      service_account = google_service_account.industrial_dashboards_feed[each.key].email
      max_retries     = 0
      timeout         = "120s"

      containers {
        # Starts with the image the site runs now; the dashboard's workflow updates both
        image   = google_cloud_run_v2_service.industrial_dashboards[0].template[0].containers[0].image
        command = ["node"]
        args    = ["feed/simulate.mjs"]

        env {
          name  = "DRIVE_FILE_ID"
          value = var.industrial_dashboards_drive_file_id
        }

        env {
          name  = "PLANT_TZ"
          value = each.value.time_zone
        }

        resources {
          limits = {
            cpu    = "1"
            memory = "512Mi"
          }
        }
      }
    }
  }

  lifecycle {
    ignore_changes = [
      template[0].template[0].containers[0].image,
      client,
      client_version,
    ]
  }
}

# Can start this one job and nothing else
resource "google_service_account" "industrial_dashboards_feed_scheduler" {
  for_each = local.feed

  project      = var.project_id
  account_id   = "dashboards-feed-scheduler"
  display_name = "Starts the Industrial Dashboards feed job"
}

resource "google_cloud_run_v2_job_iam_member" "industrial_dashboards_feed_scheduler" {
  for_each = local.feed

  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_job.industrial_dashboards_feed[each.key].name
  role     = "roles/run.invoker"
  member   = google_service_account.industrial_dashboards_feed_scheduler[each.key].member
}

resource "google_cloud_scheduler_job" "industrial_dashboards_feed" {
  for_each = local.feed

  project          = var.project_id
  region           = var.region
  name             = "industrial-dashboards-feed"
  description      = "Adds new simulated readings to the Industrial Dashboards workbook."
  schedule         = each.value.schedule
  time_zone        = each.value.time_zone
  paused           = each.value.paused
  attempt_deadline = "60s"

  http_target {
    http_method = "POST"
    uri         = "https://run.googleapis.com/v2/${google_cloud_run_v2_job.industrial_dashboards_feed[each.key].id}:run"

    oauth_token {
      service_account_email = google_service_account.industrial_dashboards_feed_scheduler[each.key].email
      scope                 = "https://www.googleapis.com/auth/cloud-platform"
    }
  }

  depends_on = [google_cloud_run_v2_job_iam_member.industrial_dashboards_feed_scheduler]
}

output "industrial_dashboards_feed_service_account" {
  value = one([for account in google_service_account.industrial_dashboards_feed : account.email])
}
