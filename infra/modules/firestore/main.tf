variable "project_id" {
  type = string
}

variable "location_id" {
  type    = string
  default = "nam5"
}

resource "google_firestore_database" "default" {
  project                     = var.project_id
  name                        = "(default)"
  location_id                 = var.location_id
  type                        = "FIRESTORE_NATIVE"
  concurrency_mode            = "OPTIMISTIC"
  app_engine_integration_mode = "DISABLED"
  delete_protection_state     = "DELETE_PROTECTION_ENABLED"
}

resource "google_firestore_index" "cards_by_pattern_published" {
  project    = var.project_id
  database   = google_firestore_database.default.name
  collection = "radar_cards"

  fields {
    field_path = "primaryPattern"
    order      = "ASCENDING"
  }

  fields {
    field_path = "publishedAt"
    order      = "DESCENDING"
  }
}

resource "google_firestore_index" "cards_by_status_published" {
  project    = var.project_id
  database   = google_firestore_database.default.name
  collection = "radar_cards"

  fields {
    field_path = "status"
    order      = "ASCENDING"
  }

  fields {
    field_path = "publishedAt"
    order      = "DESCENDING"
  }
}

output "database_name" {
  value = google_firestore_database.default.name
}
