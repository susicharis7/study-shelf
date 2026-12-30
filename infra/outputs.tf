output "server" {
  description = "The IP address of the server"
  value       = digitalocean_droplet.server.ipv4_address
}

output "app_url" {
  value = "https://${var.domain}"
}

output "domain" {
  value = var.domain
}
