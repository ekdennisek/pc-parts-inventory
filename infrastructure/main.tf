terraform {
  required_version = ">= 1.11"

  required_providers {
    scaleway = {
      source  = "scaleway/scaleway"
      version = "~> 2.96"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.7"
    }
  }

  # Credentials come from AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY, set to the Scaleway API key
  backend "s3" {
    bucket                      = "ekdennisek-pc-parts-tfstate"
    key                         = "ppi.tfstate"
    region                      = "fr-par"
    endpoints                   = { s3 = "https://s3.fr-par.scw.cloud" }
    use_lockfile                = true
    skip_credentials_validation = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
  }
}

provider "scaleway" {
  region = local.region
  zone   = "${local.region}-1"
}

locals {
  region = "fr-par"
}

variable "domain" {
  description = "Domain of the site. Must have a CNAME record pointing to the cname_target output."
  type        = string
}

variable "domain_ready" {
  description = "Set to true once the CNAME record resolves. The certificate can't be issued before that."
  type        = bool
}

# The rest are secrets, set as TF_VAR_ environment variables

variable "api_application_id" {
  description = "ID of the IAM application ppi-api, which the backend logs in to the database as"
  type        = string
}

variable "api_access_key" {
  description = "Access key of the same API key as api_secret_key"
  type        = string

  validation {
    condition     = startswith(var.api_access_key, "SCW")
    error_message = "The access key of ppi-api is missing. Is the secret API_ACCESS_KEY set?"
  }
}

variable "api_secret_key" {
  description = "Secret key of an API key for ppi-api"
  type        = string
  sensitive   = true
}

variable "jwt_secret" {
  description = "Signs the login tokens. Changing it logs everyone out."
  type        = string
  sensitive   = true

  validation {
    condition     = length(var.jwt_secret) >= 32
    error_message = "The JWT secret must have at least 32 characters."
  }
}

variable "data_project_id" {
  description = "ID of the project pc-parts-data"
  type        = string

  validation {
    condition     = can(regex("^[0-9a-f-]{36}$", var.data_project_id))
    error_message = "The ID of the project pc-parts-data is missing. Is the secret DATA_PROJECT_ID set?"
  }
}

# --- Frontend ---

resource "scaleway_object_bucket" "site" {
  name = "dennisek-ppi-site"
}

resource "scaleway_object_bucket_acl" "site" {
  bucket = scaleway_object_bucket.site.name
  acl    = "public-read"
}

resource "scaleway_object_bucket_website_configuration" "site" {
  bucket = scaleway_object_bucket.site.name

  index_document {
    suffix = "index.html"
  }

  # Client-side routes such as /games don't exist as files
  error_document {
    key = "index.html"
  }
}

# --- Database ---

# Sleeps, and costs nothing but storage, when it hasn't been used for five minutes. Its address is
# public, but only IAM users and applications with permission for it can log in.
resource "scaleway_sdb_sql_database" "main" {
  name    = "pc-parts"
  min_cpu = 0
  max_cpu = 1

  lifecycle {
    prevent_destroy = true
  }
}

# --- Published data ---

# A copy of the data in the database, which the backend writes on every change and reads for visitors.
# It has a project of its own because storage permissions apply to whole projects: in the main one,
# the backend would also get access to the OpenTofu state and the site.
resource "scaleway_object_bucket" "data" {
  name       = "dennisek-ppi-data"
  project_id = var.data_project_id

  # Keeps every earlier version, so that mistakes can be undone
  versioning {
    enabled = true
  }

  lifecycle {
    prevent_destroy = true
  }
}

# --- Backend ---

# Built by "npm run build -w backend"
data "archive_file" "api" {
  type        = "zip"
  source_dir  = "${path.module}/../backend/dist/function"
  output_path = "${path.module}/../backend/dist/function.zip"
}

# Scaleway rejects names as short as "ppi" for namespaces
resource "scaleway_function_namespace" "api" {
  name = "pc-parts"
}

# The backend doesn't need this much memory, but the CPU share follows it, and more CPU makes cold starts
# faster. So does sandbox v2, compared to v1.
resource "scaleway_function" "api" {
  namespace_id = scaleway_function_namespace.api.id
  name         = "pc-parts-api"
  runtime      = "node24"
  handler      = "handler.handle"
  privacy      = "public"
  http_option  = "redirected"
  memory_limit = 1024
  sandbox      = "v2"
  min_scale    = 0
  max_scale    = 2
  timeout      = 15
  zip_file     = data.archive_file.api.output_path
  zip_hash     = data.archive_file.api.output_sha256
  deploy       = true

  # Read in backend/src/env.ts
  environment_variables = {
    ALLOWED_ORIGIN     = "https://${var.domain}"
    DATABASE_URL       = scaleway_sdb_sql_database.main.endpoint
    DATABASE_USER      = var.api_application_id
    STORAGE_URL        = "https://${scaleway_object_bucket.data.name}.s3.${local.region}.scw.cloud"
    STORAGE_REGION     = local.region
    STORAGE_ACCESS_KEY = "${var.api_access_key}@${var.data_project_id}"
  }
  secret_environment_variables = {
    DATABASE_PASSWORD  = var.api_secret_key
    JWT_SECRET         = var.jwt_secret
    STORAGE_SECRET_KEY = var.api_secret_key
  }
}

# --- Edge Services: domain -> certificate -> bucket ---

# The Starter plan allows one backend per pipeline, so this only serves the frontend. The browser
# calls the function on its own address.

resource "scaleway_edge_services_plan" "main" {
  name = "starter"
}

resource "scaleway_edge_services_pipeline" "main" {
  name       = "ppi"
  depends_on = [scaleway_edge_services_plan.main]
}

resource "scaleway_edge_services_backend_stage" "site" {
  pipeline_id = scaleway_edge_services_pipeline.main.id

  s3_backend_config {
    bucket_name   = scaleway_object_bucket.site.name
    bucket_region = local.region
    is_website    = true
  }
}

resource "scaleway_edge_services_tls_stage" "main" {
  pipeline_id         = scaleway_edge_services_pipeline.main.id
  backend_stage_id    = scaleway_edge_services_backend_stage.site.id
  managed_certificate = var.domain_ready
}

resource "scaleway_edge_services_dns_stage" "main" {
  pipeline_id  = scaleway_edge_services_pipeline.main.id
  tls_stage_id = scaleway_edge_services_tls_stage.main.id
  fqdns        = var.domain_ready ? [var.domain] : []
}

resource "scaleway_edge_services_head_stage" "main" {
  pipeline_id   = scaleway_edge_services_pipeline.main.id
  head_stage_id = scaleway_edge_services_dns_stage.main.id
}

# --- Outputs ---

output "cname_target" {
  description = "What the CNAME record of the domain should point to. Also serves the site directly."
  # The default_fqdn of the DNS stage is empty, but the address always has this form
  value = "${scaleway_edge_services_pipeline.main.id}.svc.edge.scw.cloud"
}

output "api_url" {
  description = "Address of the backend, built into the frontend as VITE_API_URL"
  value       = "https://${scaleway_function.api.domain_name}"
}

output "database_url" {
  description = "Address of the database, without username and password"
  value       = scaleway_sdb_sql_database.main.endpoint
}

output "data_bucket" {
  value = scaleway_object_bucket.data.name
}

output "site_bucket" {
  value = scaleway_object_bucket.site.name
}
