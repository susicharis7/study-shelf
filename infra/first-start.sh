# Runs once, as root, when the server starts for the first time. Terraform puts the settings
# DOMAIN, REPOSITORY, IMAGES and DEPLOY_KEY above it.
# shellcheck shell=bash disable=SC2154
set -euo pipefail

APP=/opt/study-shelf

# Memory on the disk, for short peaks
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile >/dev/null
swapon /swapfile
echo "/swapfile none swap sw 0 0" >>/etc/fstab

# From Ubuntu itself, so its automatic security updates include Docker
export DEBIAN_FRONTEND=noninteractive
apt-get -o DPkg::Lock::Timeout=300 update -q
apt-get -o DPkg::Lock::Timeout=300 install -qy docker.io docker-compose-v2 git cron

useradd --create-home --shell /bin/bash --groups docker deploy
install -d -o deploy -g deploy -m 750 "$APP" "$APP/backups"

# Random secrets that exist only here. The owner adds the key for Groq later.
(
  umask 077
  {
    echo "DOMAIN=$DOMAIN"
    echo "IMAGES=$IMAGES"
    for name in DB_PASSWORD JWT_SECRET DIGEST_SECRET N8N_ENCRYPTION_KEY; do
      secret=$(openssl rand -hex 32)
      echo "$name=$secret"
    done
    echo "GROQ_API_KEY="
  } >"$APP/settings.env"
)
chown deploy:deploy "$APP/settings.env"

runuser -u deploy -- git clone --quiet "$REPOSITORY" "$APP/repo"

# The only thing that the key of GitHub can do
cat >/usr/local/bin/study-shelf-deploy <<'SCRIPT'
#!/bin/bash
# Puts a commit online. It must be in main, so nothing without a merge can get here.
set -euo pipefail
commit=${SSH_ORIGINAL_COMMAND:-}
if ! [[ $commit =~ ^[0-9a-f]{40}$ ]]; then
  echo "Send only the full ID of a commit." >&2
  exit 1
fi
cd /opt/study-shelf/repo
exec 9>/opt/study-shelf/deploy.lock
if ! flock --nonblock 9; then
  echo "Another deploy is running." >&2
  exit 1
fi
git fetch --quiet origin main
if ! git merge-base --is-ancestor "$commit" origin/main 2>/dev/null; then
  echo "This commit is not in main." >&2
  exit 1
fi
git checkout --quiet --force --detach "$commit"
exec deploy/deploy.sh "$commit"
SCRIPT
chmod 755 /usr/local/bin/study-shelf-deploy

install -d -o deploy -g deploy -m 700 /home/deploy/.ssh
echo "restrict,command=\"/usr/local/bin/study-shelf-deploy\" $DEPLOY_KEY" \
  >/home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys

echo "15 2 * * * deploy /opt/study-shelf/repo/deploy/backup.sh 2>&1 | logger -t study-shelf-backup" \
  >/etc/cron.d/study-shelf

touch "$APP/ready"
