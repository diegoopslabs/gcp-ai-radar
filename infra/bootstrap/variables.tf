variable "target_project_id" {
  description = "Project that infra/ manages."
  type        = string
}

variable "pipeline_project_id" {
  description = "Separate project for the pipeline's accounts and state bucket. Nothing else should run in it: whoever can act as service accounts there controls the pipeline."
  type        = string

  validation {
    condition     = var.pipeline_project_id != var.target_project_id
    error_message = "Use a separate project, because accounts in the target project can act as every service account in it."
  }
}

variable "state_bucket" {
  description = "Existing private bucket in the pipeline project, with uniform access and versioning."
  type        = string
}

variable "state_prefix" {
  description = "Prefix of the infra/ state in the bucket."
  type        = string
  default     = "gcp-ai-radar/infra"
}

variable "runtime_service_accounts" {
  description = "Account IDs in the target project that Cloud Run and Pub/Sub run as. The applier must be able to act as them to update those services."
  type        = set(string)
}

variable "github_repository_id" {
  description = "Numeric GitHub repository ID, which cannot be taken over by renaming."
  type        = string
  default     = "1512726349"
}

variable "github_owner_id" {
  description = "Numeric GitHub owner ID."
  type        = string
  default     = "9256149"
}

variable "github_workflow_ref" {
  description = "The only workflow file and branch allowed to sign in."
  type        = string
  default     = "diegoopslabs/gcp-ai-radar/.github/workflows/terraform.yml@refs/heads/main"
}

variable "dashboard_deploy" {
  description = "Lets one GitHub repository deploy one Cloud Run service in the target project. Leave null to skip."
  type = object({
    github_repository_id    = string
    github_workflow_ref     = string
    region                  = string
    service                 = string
    runtime_service_account = string
    feed_job                = optional(string)
    feed_service_account    = optional(string)
  })
  default = null
}
