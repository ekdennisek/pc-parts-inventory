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

# --- Backend ---

# Built by "npm run build -w backend"
data "archive_file" "api" {
  type        = "zip"
  source_dir  = "${path.module}/../../backend/dist/function"
  output_path = "${path.module}/../../backend/dist/function.zip"
}

# Scaleway rejects names as short as "ppi" for namespaces
resource "scaleway_function_namespace" "api" {
  name = "pc-parts"
}

resource "scaleway_function" "api" {
  namespace_id = scaleway_function_namespace.api.id
  name         = "pc-parts-api"
  runtime      = "node24"
  handler      = "handler.handle"
  privacy      = "public"
  http_option  = "redirected"
  memory_limit = 256
  min_scale    = 0
  max_scale    = 2
  timeout      = 15
  zip_file     = data.archive_file.api.output_path
  zip_hash     = data.archive_file.api.output_sha256
  deploy       = true
}

# --- Edge Services: domain -> certificate -> route -> function or bucket ---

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

resource "scaleway_edge_services_backend_stage" "api" {
  pipeline_id = scaleway_edge_services_pipeline.main.id

  function_backend_config {
    function_id = scaleway_function.api.id
    region      = local.region
  }
}

resource "scaleway_edge_services_route_stage" "main" {
  pipeline_id      = scaleway_edge_services_pipeline.main.id
  backend_stage_id = scaleway_edge_services_backend_stage.site.id

  rule {
    backend_stage_id = scaleway_edge_services_backend_stage.api.id

    rule_http_match {
      path_filter {
        path_filter_type = "regex"
        value            = "^/api(/.*)?$"
      }
    }
  }
}

resource "scaleway_edge_services_tls_stage" "main" {
  pipeline_id         = scaleway_edge_services_pipeline.main.id
  route_stage_id      = scaleway_edge_services_route_stage.main.id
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
  value       = scaleway_edge_services_dns_stage.main.default_fqdn
}

output "site_bucket" {
  value = scaleway_object_bucket.site.name
}
