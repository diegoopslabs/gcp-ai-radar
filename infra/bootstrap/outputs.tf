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

output "dashboard_deploy" {
  description = "Values for the dashboard repository's GitHub variables."
  value = {
    for key, _ in local.dashboard : key => {
      service_account            = google_service_account.dashboard_deployer[key].email
      workload_identity_provider = google_iam_workload_identity_pool_provider.dashboard[key].name
      artifact_repository        = google_artifact_registry_repository.dashboard[key].repository_id
    }
  }
}
