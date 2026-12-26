#!/bin/bash
# Runs on the AWS server as root. deploy.sh starts it. Safe to run again.
set -euo pipefail
BUCKET=$1 HOST=$2
export DEBIAN_FRONTEND=noninteractive HOME=/root

if ! command -v docker >/dev/null; then
  apt-get update -q
  apt-get install -yq docker.io docker-compose-v2 docker-buildx unattended-upgrades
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
ALLOW_SETUP=false
COMPOSE_FILE=compose.yaml:compose.aws.yaml
ENV
  )
fi

# Load the workspace from the Mac once, before anything is reachable from the internet.
docker compose up -d --wait db
query() { docker compose exec -T db psql -U shortlist -d shortlist -v ON_ERROR_STOP=1 "$@"; }
if [ "$(query -Atc "select to_regclass('records') is null")" = t ]; then
  aws s3 cp --only-show-errors "s3://$BUCKET/setup/workspace.sql" - | query -q --single-transaction >/dev/null
  aws s3 rm --only-show-errors "s3://$BUCKET/setup/workspace.sql"
fi
[ "$(query -Atc "select count(*) from records where id='owner'")" = 1 ] || { echo "No password set in the workspace; stopping."; exit 1; }

docker compose up -d --build --wait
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
echo "READY https://$HOST"
