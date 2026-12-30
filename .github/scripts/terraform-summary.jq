# Public summary of `terraform show -json <plan>`: actions and addresses only.
# Instance keys are hidden because they can hold emails or other private values.
def hide: gsub("\\[\"(\\\\.|[^\"\\\\])*\"\\]"; "[hidden]");
def action_name:
  if . == ["create"] then "create"
  elif . == ["update"] then "update"
  elif . == ["delete"] then "DELETE"
  elif (index("delete") and index("create")) then "REPLACE"
  else join("+") end;
# What the pipeline may apply, matching the applier role in infra/bootstrap.
# Everything else (project roles, service accounts, secrets, APIs, databases...) is
# applied by the owner by hand.
def allowed: {
  google_artifact_registry_repository: ["update"],
  google_cloud_run_v2_service: ["update"],
  google_cloud_scheduler_job: ["update"],
  google_compute_backend_service: ["create", "update", "delete"],
  google_compute_managed_ssl_certificate: ["create", "delete"],
  google_compute_region_network_endpoint_group: ["create", "delete"],
  google_compute_target_https_proxy: ["update"],
  google_compute_url_map: ["update"],
  google_dns_record_set: ["create", "update", "delete"],
  google_firestore_index: ["create", "delete"],
  google_iap_web_backend_service_iam_member: ["create", "delete"],
  google_pubsub_subscription: ["update"],
  google_pubsub_topic: ["update"]
};
def owner_only: (.change.actions - (allowed[.type] // [])) != [];
[.resource_changes[]? | select(.change.actions != ["no-op"] and .change.actions != ["read"])] as $c
| {
    owner_only: ([$c[] | select(owner_only)] | length > 0),
    text: (
      [ "\([$c[] | select(.change.actions == ["create"])] | length) to create, "
        + "\([$c[] | select(.change.actions == ["update"])] | length) to update, "
        + "\([$c[] | select(.change.actions == ["delete"])] | length) to delete, "
        + "\([$c[] | select((.change.actions | index("delete")) and (.change.actions | index("create")))] | length) to replace" ]
      + [ $c[] | "  \(.change.actions | action_name)  \(.address | hide)\(if owner_only then "  (owner only)" else "" end)" ]
      | join("\n"))
  }
