# Deploying to Scaleway

[main.tf](main.tf) describes everything: a bucket for the frontend, an Edge Services pipeline that
serves it on `ppi.dennisek.se`, a serverless function for the backend, which the browser calls on the
function's own address, a serverless database for the games, the parts and the login, and a private bucket with a
copy of the games and parts for visitors. Every push to `master` deploys through [GitHub Actions](../.github/workflows/github-actions.yml).

## First-time setup

1. In the Scaleway console:
    - Create the projects `pc-parts` and `pc-parts-data`. The second one only holds the bucket with the
      published data, as storage permissions apply to whole projects.
    - Create the private bucket `ekdennisek-pc-parts-tfstate` in Paris, with versioning, for the OpenTofu state.
    - Create the IAM applications below, each with a policy that has one rule per project. Check that
      each policy is attached to its application.

        | Application  | Used by        | `pc-parts`                                                                                                   | `pc-parts-data`                                         |
        | ------------ | -------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
        | `ppi-deploy` | GitHub Actions | `ObjectStorageFullAccess`, `FunctionsFullAccess`, `EdgeServicesFullAccess`, `ServerlessSQLDatabaseFullAccess` | `ObjectStorageFullAccess`                               |
        | `ppi-api`    | The backend    | `ServerlessSQLDatabaseDataReadWrite`                                                                         | `ObjectStorageObjectsRead`, `ObjectStorageObjectsWrite` |

    - Create an API key for each application, with `pc-parts` as its preferred project.
2. Add these secrets to the GitHub repository:

    | Secret                        | Value                                                       |
    | ----------------------------- | ----------------------------------------------------------- |
    | `SCW_ACCESS_KEY`              | Access key of `ppi-deploy`                                  |
    | `SCW_SECRET_KEY`              | Secret key of `ppi-deploy`                                  |
    | `DEPLOY_APPLICATION_ID`       | Application ID of `ppi-deploy`                              |
    | `API_ACCESS_KEY`              | Access key of `ppi-api`                                     |
    | `API_SECRET_KEY`              | Secret key of `ppi-api`                                     |
    | `API_APPLICATION_ID`          | Application ID of `ppi-api`                                 |
    | `JWT_SECRET`                  | Output of `openssl rand -base64 48`. Changing it logs you out |
    | `SCW_DEFAULT_PROJECT_ID`      | ID of the project `pc-parts`                                |
    | `DATA_PROJECT_ID`             | ID of the project `pc-parts-data`                           |
    | `SCW_DEFAULT_ORGANIZATION_ID` | ID of the organization                                      |

3. Push to `master`. When the workflow is done, its log ends with the `cname_target`. Check that the
   page opens on that address. It can't show any data there, as the API only accepts calls from
   `ppi.dennisek.se`.
4. At the DNS provider of `dennisek.se`, add a CNAME record from `ppi` to the `cname_target`.
5. When `dig +short CNAME ppi.dennisek.se` shows the target, set `domain_ready = true` in
   [terraform.tfvars](terraform.tfvars) and push. The certificate takes a few minutes.
6. Create the user, as described below.

## Creating the user or changing the password

This runs on your own computer, and only sends a hash of the password to the database.

1. In the Scaleway console, create the IAM application `ppi-admin` with a policy for the project
   containing `ServerlessSQLDatabaseDataReadWrite`. Limit the policy to your own IP address with the
   condition `request.ip == "<your address>"`.
2. Create an API key for it that expires soon, such as within an hour.
3. Copy the address of the database from its page in the console, in the form
   `postgres://<host>:5432/<name>?sslmode=require`. Then, from the repository root:

    ```bash
    export DATABASE_URL='postgres://<host>:5432/<name>?sslmode=require'
    export DATABASE_USER='<application ID of ppi-admin>'
    read -rsp 'Secret key: ' DATABASE_PASSWORD && export DATABASE_PASSWORD
    npm run set-password -w backend -- <username>
    unset DATABASE_URL DATABASE_USER DATABASE_PASSWORD
    ```

    The script says which database it is about to change. If that is `localhost`, the variables are
    not set.
4. Delete the API key.

## Running it locally

Set the four `SCW_` variables above, plus `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` with the same
Scaleway key for the state bucket, and the `TF_VAR_` variables listed in the
[workflow](../.github/workflows/github-actions.yml). The state contains the secrets of the backend, so
the state bucket must stay private. Then, from the repository root:

```bash
npm run build -w backend
tofu -chdir=infrastructure init
tofu -chdir=infrastructure plan
```
