variable "project_id" {
  type = string
}

variable "github_token_secret" {
  type = string
}

resource "google_secret_manager_secret" "github_token" {
  project   = var.project_id
  secret_id = var.github_token_secret

  replication {
    auto {}
  }

  labels = {
    app = "gcp-ai-radar"
  }
}

output "github_token_secret_id" {
  value = google_secret_manager_secret.github_token.secret_id
}
