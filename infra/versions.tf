terraform {
  required_version = ">= 1.6"

  required_providers {
    digitalocean = {
      source  = "digitalocean/digitalocean"
      version = "~> 2.115"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.30"
    }
  }
}

# The tokens come from the terminal: DIGITALOCEAN_TOKEN and CLOUDFLARE_API_TOKEN.
provider "digitalocean" {}
provider "cloudflare" {}
