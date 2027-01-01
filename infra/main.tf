# One server at DigitalOcean for the whole app, and the two DNS records at Cloudflare.
# No secret is in here: the server creates its own on the first start.

locals {
  keys = pathexpand(var.keys_folder)

  # The settings of the first start, and then the script itself
  first_start = <<-EOT
    #!/bin/bash
    DOMAIN='${var.domain}'
    REPOSITORY='https://github.com/${var.repository}'
    IMAGES='ghcr.io/${lower(var.repository)}'
    DEPLOY_KEY='${trimspace(file("${local.keys}/deploy.pub"))}'
    ${indent(0, file("${path.module}/first-start.sh"))}
  EOT
}

resource "digitalocean_ssh_key" "owner" {
  name       = "study-shelf-owner"
  public_key = trimspace(file("${local.keys}/owner.pub"))
}

resource "digitalocean_droplet" "server" {
  name      = "study-shelf"
  image     = "ubuntu-24-04-x64"
  region    = var.region
  size      = var.size
  ssh_keys  = [digitalocean_ssh_key.owner.id]
  user_data = local.first_start

  lifecycle {
    # A change of these would replace the server and delete its data.
    ignore_changes = [user_data, image, ssh_keys]
  }
}

resource "digitalocean_firewall" "server" {
  name        = "study-shelf"
  droplet_ids = [digitalocean_droplet.server.id]

  # SSH, http:// and https://
  dynamic "inbound_rule" {
    for_each = ["22", "80", "443"]
    content {
      protocol         = "tcp"
      port_range       = inbound_rule.value
      source_addresses = ["0.0.0.0/0", "::/0"]
    }
  }

  dynamic "outbound_rule" {
    for_each = ["tcp", "udp"]
    content {
      protocol              = outbound_rule.value
      port_range            = "1-65535"
      destination_addresses = ["0.0.0.0/0", "::/0"]
    }
  }
}

resource "cloudflare_dns_record" "app" {
  zone_id = var.cloudflare_zone_id
  name    = var.domain
  type    = "A"
  content = digitalocean_droplet.server.ipv4_address
  ttl     = 300
  # Only the address. With the proxy, long answers of Ask would be cut off.
  proxied = false
}

# The address with www. Caddy leads it to the one without.
resource "cloudflare_dns_record" "www" {
  zone_id = var.cloudflare_zone_id
  name    = "www.${var.domain}"
  type    = "A"
  content = digitalocean_droplet.server.ipv4_address
  ttl     = 300
  proxied = false
}
