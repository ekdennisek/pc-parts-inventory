# Deploying to Scaleway

[main.tf](main.tf) describes everything: a bucket for the frontend, an Edge Services pipeline that
serves it on `ppi.dennisek.se`, and a serverless function for the backend, which the browser calls on
the function's own address. Every push to `master` deploys through [GitHub Actions](../../.github/workflows/github-actions.yml).

## First-time setup

1. In the Scaleway console:
    - Create the project `pc-parts`.
    - Create the private bucket `ekdennisek-pc-parts-tfstate` in Paris, with versioning, for the OpenTofu state.
    - Create the IAM application `ppi-deploy` with a policy for the project containing
      `ObjectStorageFullAccess`, `FunctionsFullAccess` and `EdgeServicesFullAccess`.
    - Create an API key for the application, with `pc-parts` as its preferred project.
2. Add these secrets to the GitHub repository: `SCW_ACCESS_KEY`, `SCW_SECRET_KEY`,
   `SCW_DEFAULT_PROJECT_ID` and `SCW_DEFAULT_ORGANIZATION_ID`.
3. Push to `master`. When the workflow is done, its log ends with the `cname_target`. Check that the
   site works on that address.
4. At the DNS provider of `dennisek.se`, add a CNAME record from `ppi` to the `cname_target`.
5. When `dig +short CNAME ppi.dennisek.se` shows the target, set `domain_ready = true` in
   [terraform.tfvars](terraform.tfvars) and push. The certificate takes a few minutes.

## Running it locally

Set the four variables above, plus `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` with the same
Scaleway key for the state bucket. Then, from the repository root:

```bash
npm run build -w backend
tofu -chdir=infrastructure/scaleway init
tofu -chdir=infrastructure/scaleway plan
```

## Removing the old AWS deployment

The CDK stack in the parent folder still serves `ppi.dennisek.com`. It is no longer deployed, and
must not be: the frontend now needs the backend, which only exists on Scaleway. Once the new site
works, run `npx cdk destroy` in `infrastructure` with `DOMAIN_NAME` set, then delete the CDK files.
