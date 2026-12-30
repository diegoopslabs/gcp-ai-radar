# Terraform pipeline setup

`.github/workflows/terraform.yml` plans `infra/` when it changes on `main`, waits for approval, then applies exactly the plan that was reviewed. This folder creates its keyless sign-in and permissions. The owner applies it by hand.

## One-time setup

1. Create a separate Google Cloud project with billing, used only for this pipeline.
2. Create a private bucket in it with uniform access, public access prevention and versioning, and move the `infra/` state there.
3. Copy `backend.hcl.example` and `terraform.tfvars.example`, fill them in, then run `terraform init -backend-config=backend.hcl` and `terraform apply` here.
4. Upload the real `infra/terraform.tfvars` to `config/terraform.tfvars` in the bucket. Upload it again whenever it changes.
5. In GitHub, create the environment `terraform-apply`: add yourself as required reviewer, allow only the `main` branch, and turn off administrator bypass.
6. Add the repository secrets `TF_STATE_BUCKET`, `TF_WIF_PROVIDER`, `TF_PLAN_SA` and `TF_APPLY_SA`.
7. Set the repository variable `TERRAFORM_PIPELINE_ENABLED` to `true`. Until then the workflow does nothing.

## Every run

The public log shows only counts and resource addresses, with instance keys hidden. Read the full plan in the bucket at the path the log prints before approving. A waiting run blocks newer ones, so reject it if it is out of date.

Changes marked *owner only* are never applied by the pipeline. Run those from `infra/` yourself.

## Dashboard deploys

Set `dashboard_deploy` to let a separate repository deploy its own Cloud Run service. Its account can only push to its own image registry, update that one service and act as that service's runtime account. With `feed_job` and `feed_service_account` set, it can do the same for one scheduled job. It accepts sign-ins only from that repository's named workflow on `main`. The `dashboard_deploy` output has the values for that repository's GitHub variables.
