#!/usr/bin/env bash
# Plans infra/ and stores everything detailed in the private state bucket.
# This log is public: print only what terraform-summary.jq returns.
set -euo pipefail
umask 077

here="$(cd "$(dirname "$0")" && pwd)"
infra="$here/../../infra"
work="$(mktemp -d)"
log="$work/terraform.log"
dest="plans/${GITHUB_SHA}/${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"
: >"$log"

store() { gcloud storage cp "$1" "gs://${STATE_BUCKET}/${dest}/$2" --quiet >>"$log" 2>&1; }

finish() {
  local code=$?
  trap - EXIT
  if [ "$code" -ne 0 ]; then
    cp "$log" "$work/failed.log"
    if store "$work/failed.log" plan-failed.log; then
      echo "::error::Terraform plan failed. The details are in the private bucket at ${dest}/plan-failed.log"
    else
      echo "::error::Terraform plan failed, and its log could not be stored in the private bucket."
    fi
  fi
  rm -rf "$work"
  exit "$code"
}
trap finish EXIT

gcloud storage cp "gs://${STATE_BUCKET}/config/terraform.tfvars" "$work/terraform.tfvars" --quiet >>"$log" 2>&1

terraform -chdir="$infra" init -no-color -lockfile=readonly \
  -backend-config="bucket=${STATE_BUCKET}" -backend-config="prefix=${STATE_PREFIX}" >>"$log" 2>&1

# The planner cannot write the state, so it takes no lock. Only one run happens at a time.
code=0
terraform -chdir="$infra" plan -no-color -lock=false -detailed-exitcode \
  -var-file="$work/terraform.tfvars" -out="$work/tfplan" >>"$log" 2>&1 || code=$?
[ "$code" -eq 0 ] || [ "$code" -eq 2 ] || exit "$code"

if [ "$code" -eq 0 ]; then
  echo "No changes."
  {
    echo "has_changes=false"
    echo "owner_only=false"
  } >>"$GITHUB_OUTPUT"
  exit 0
fi

terraform -chdir="$infra" show -no-color "$work/tfplan" >"$work/plan.txt" 2>>"$log"
terraform -chdir="$infra" show -json "$work/tfplan" 2>>"$log" | jq -f "$here/terraform-summary.jq" >"$work/summary.json" 2>>"$log"
store "$work/tfplan" tfplan
store "$work/plan.txt" plan.txt

owner_only="$(jq -r .owner_only "$work/summary.json")"
{
  echo "has_changes=true"
  echo "owner_only=${owner_only}"
  echo "plan_path=${dest}/tfplan"
  echo "plan_sha256=$(sha256sum "$work/tfplan" | cut -d' ' -f1)"
  echo "planned_at=$(date +%s)"
} >>"$GITHUB_OUTPUT"

jq -r .text "$work/summary.json" | tee -a "$GITHUB_STEP_SUMMARY"
echo "Full plan, private: ${dest}/plan.txt" | tee -a "$GITHUB_STEP_SUMMARY"
if [ "$owner_only" = true ]; then
  echo "::warning::This plan includes changes the pipeline may not make, marked owner only. Nothing will be applied; the owner applies it by hand."
fi
