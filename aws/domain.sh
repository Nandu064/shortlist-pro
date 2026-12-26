#!/bin/bash
# Run on the AWS server: sudo bash /opt/shortlist/aws/domain.sh jobs.example.com [www.jobs.example.com]
# Moves the site to a new name. The current address stays in use until the new one has HTTPS.
set -euo pipefail
cd /opt/shortlist
new=$1 also=${2:-}
for name in $new $also; do
  [[ $name =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ ]] || { echo "$name doesn't look like a domain."; exit 1; }
done
old=$(sed -n 's/^SITE_HOST=//p' .env)
[ "$old" != "$new" ] || { echo "Already using $new."; exit 0; }
put() { sed -i "/^$1=/d" .env; echo "$1=$2" >> .env; }
start() { docker compose up -d --wait > /var/log/shortlist-domain.log 2>&1 || { tail -20 /var/log/shortlist-domain.log; exit 1; }; }
join() { local names="$*"; echo "${names// /, }"; }

before=$(sed -n 's/^OTHER_HOSTS=//p' .env)
put OTHER_HOSTS "$(join $new $also)"
start
for _ in {1..40}; do
  if curl -so /dev/null -m 5 "https://$new/"; then ok=1; break; fi
  sleep 3
done
if [ -z "${ok:-}" ]; then
  echo "No certificate for $new yet, so the site stays at https://$old. Recent messages:"
  docker compose logs --since 3m --no-log-prefix caddy | grep -iE "error|rate" | tail -5 | cut -c1-600
  put OTHER_HOSTS "$before"
  start
  exit 1
fi
put SITE_HOST "$new"
put APP_URL "https://$new"
put OTHER_HOSTS "$(join $old $also)"
start
echo "ShortlistPro is now at https://$new"
