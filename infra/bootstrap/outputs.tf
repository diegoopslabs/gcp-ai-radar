output "workload_identity_provider" {
  description = "GitHub secret TF_WIF_PROVIDER."
  value       = google_iam_workload_identity_pool_provider.github.name
}

output "planner_service_account" {
  description = "GitHub secret TF_PLAN_SA."
  value       = google_service_account.planner.email
}

output "applier_service_account" {
  description = "GitHub secret TF_APPLY_SA."
  value       = google_service_account.applier.email
}
