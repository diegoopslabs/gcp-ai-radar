#!/usr/bin/env bash
# Applies exactly the plan that was reviewed. This log is public.
set -euo pipefail
umask 077

here="$(cd "$(dirname "$0")" && pwd)"
infra="$here/../../infra"
work="$(mktemp -d)"
log="$work/terraform.log"
dest="logs/${GITHUB_SHA}/${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"
max_age=$((12 * 60 * 60))
: >"$log"

finish() {
  local code=$?
  trap - EXIT
  cp "$log" "$work/apply.log"
  if gcloud storage cp "$work/apply.log" "gs://${STATE_BUCKET}/${dest}/apply.log" --quiet >/dev/null 2>&1; then
    echo "Full log, private: ${dest}/apply.log"
  else
    echo "::warning::The full log could not be stored in the private bucket."
  fi
  [ "$code" -eq 0 ] || echo "::error::Terraform apply did not finish. Check the private log before running it again."
  rm -rf "$work"
  exit "$code"
}
trap finish EXIT

stop() { echo "::error::$1"; exit 1; }

[[ "$PLAN_PATH" =~ ^plans/${GITHUB_SHA}/[0-9]+-[0-9]+/tfplan$ ]] || stop "Unexpected plan path."
[[ "$PLAN_SHA256" =~ ^[0-9a-f]{64}$ && "$PLANNED_AT" =~ ^[0-9]+$ ]] || stop "The plan's details are missing."
[ $(($(date +%s) - PLANNED_AT)) -le "$max_age" ] || stop "The plan is more than 12 hours old. Run the workflow again."

head="$(git ls-remote "https://github.com/${GITHUB_REPOSITORY}.git" refs/heads/main | cut -f1)"
[ "$head" = "$GITHUB_SHA" ] || stop "main has moved since this plan was made. Run the workflow again."

gcloud storage cp "gs://${STATE_BUCKET}/${PLAN_PATH}" "$work/tfplan" --quiet >>"$log" 2>&1
echo "${PLAN_SHA256}  $work/tfplan" | sha256sum --check --status || stop "The stored plan is not the one that was reviewed."

terraform -chdir="$infra" init -no-color -lockfile=readonly \
  -backend-config="bucket=${STATE_BUCKET}" -backend-config="prefix=${STATE_PREFIX}" >>"$log" 2>&1

# Terraform itself refuses the plan if the state changed after it was made.
terraform -chdir="$infra" apply -no-color -lock-timeout=5m "$work/tfplan" >>"$log" 2>&1
grep -E '^Apply complete! Resources: [0-9]+ added, [0-9]+ changed, [0-9]+ destroyed\.$' "$log" || echo "Apply finished."
