variable "domain" {
  description = "The address of the app, without https://"
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9-]+(\\.[a-z0-9-]+)+$", var.domain))
    error_message = "Write only the name, such as example.com."
  }
}

variable "cloudflare_zone_id" {
  description = "The Zone ID on the page of the domain at Cloudflare. It is not a secret."
  type        = string
}

variable "repository" {
  description = "The GitHub repository that the server gets the app from"
  type        = string
  default     = "susicharis7/study-shelf"
}

variable "region" {
  type    = string
  default = "fra1"
}

variable "size" {
  description = "1 processor and 2 GB of memory. Ask and n8n don't fit into 1 GB."
  type        = string
  default     = "s-1vcpu-2gb"
}

variable "keys_folder" {
  description = "Where `make live-keys` saved the SSH keys. Terraform reads only the public ones."
  type        = string
  default     = "~/.study-shelf/live"
}
