#!/bin/bash
# Runs on the AWS server as root. deploy.sh starts it. Safe to run again.
set -euo pipefail
BUCKET=$1 HOST=$2
export DEBIAN_FRONTEND=noninteractive HOME=/root

if ! command -v docker >/dev/null; then
  # AWS keeps only the start of long output, so keep this quiet.
  apt-get update -q >/dev/null
  apt-get install -yq docker.io docker-compose-v2 docker-buildx unattended-upgrades >/dev/null
fi
command -v aws >/dev/null || snap install aws-cli --classic
export PATH=$PATH:/snap/bin
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
swapon -a

mkdir -p /opt/shortlist && cd /opt/shortlist
aws s3 cp --only-show-errors "s3://$BUCKET/setup/app.tgz" /tmp/app.tgz
find . -mindepth 1 -maxdepth 1 ! -name .env -exec rm -rf {} +
tar xzf /tmp/app.tgz && rm /tmp/app.tgz
if [ ! -f .env ]; then
  (umask 077; cat > .env <<ENV
APP_URL=https://$HOST
SITE_HOST=$HOST
DB_PASSWORD=$(openssl rand -hex 24)
INVITE_CODE=$(openssl rand -hex 24)
MAX_ACCOUNTS=100
USER_STORAGE_MB=25
COMPOSE_FILE=compose.yaml:compose.aws.yaml
ENV
  )
fi
sed -i "s/^SETUP_CODE=/INVITE_CODE=/" .env

docker compose up -d --build --wait > /var/log/shortlist-install.log 2>&1 || { tail -40 /var/log/shortlist-install.log; exit 1; }
docker compose restart caddy >/dev/null 2>&1  # Reads the new Caddyfile.
docker image prune -f >/dev/null

cat > /etc/cron.daily/shortlist-backup <<CRON
#!/bin/bash
set -euo pipefail
cd /opt/shortlist
f=\$(mktemp) && trap 'rm -f "\$f"' EXIT
docker compose exec -T db pg_dump -U shortlist -d shortlist | gzip > "\$f"
/snap/bin/aws s3 cp --only-show-errors "\$f" "s3://$BUCKET/backups/\$(date +%F).sql.gz"
CRON
chmod +x /etc/cron.daily/shortlist-backup
/etc/cron.daily/shortlist-backup
SITE=$(sed -n 's/^APP_URL=//p' .env)
echo "ShortlistPro is online: $SITE"
code=$(sed -n 's/^INVITE_CODE=//p' .env)
if [ -n "$code" ]; then echo "Owner link (keep it private, and invite others from Settings): $SITE/#invite=$code"; else echo "Anyone can create an account."; fi
