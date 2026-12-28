#!/bin/bash
# Run on the AWS server. Restores a backup into a separate, temporary database and compares it with
# the live data. The live data is only read:
#   sudo bash /opt/shortlist/aws/restore.sh [2026-12-27.sql.gz]
# With --replace, the backup then takes the place of the live data, which is kept under another name.
set -euo pipefail
cd "$(dirname "$0")/.."
replace=
if [ "${1:-}" = --replace ]; then replace=yes; shift; fi
name=${1:-}
work=$(mktemp -d) box=shortlist-restore-$$
trap 'docker rm -fv $box >/dev/null 2>&1 || true; rm -rf "$work"' EXIT

if [ -f "$name" ]; then
  cp "$name" "$work/backup.sql.gz"
else
  bucket=$(grep -o 's3://[^/]*' /etc/cron.daily/shortlist-backup)
  # Other files can be there too, so only daily backups count.
  [ -n "$name" ] || name=$(/snap/bin/aws s3 ls "$bucket/backups/" | awk '{print $4}' | grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}\.sql\.gz$' | sort | tail -1)
  /snap/bin/aws s3 cp --only-show-errors "$bucket/backups/$name" "$work/backup.sql.gz"
fi
gunzip -t "$work/backup.sql.gz"
echo "Testing $name"

# The backup is loaded as one step, so a broken one leaves nothing behind.
load="psql -q -U shortlist -v ON_ERROR_STOP=1 --single-transaction"
docker run -d --name $box --network none --memory 400m -e POSTGRES_USER=shortlist -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16-alpine >/dev/null
for _ in $(seq 60); do docker exec $box pg_isready -q -h 127.0.0.1 -U shortlist && break; sleep 1; done
gunzip -c "$work/backup.sql.gz" | docker exec -i $box $load -d shortlist >/dev/null

# Counts every kind of record, with a fingerprint of all its contents. No contents are printed.
sum="select kind, count(*), md5(string_agg(md5(r::text), '' order by id collate \"C\")) from records r group by kind order by kind collate \"C\""
docker exec $box psql -U shortlist -d shortlist -At -c "$sum" > "$work/backup"
docker compose exec -T db psql -U shortlist -d shortlist -At -c "$sum" < /dev/null > "$work/live"
grep -q '^login|' "$work/backup" || { echo "This backup has no accounts in it. Stopping."; exit 1; }
awk -F'|' '
  FNR == NR { live[$1] = $2; print_[$1] = $3; next }
  { printf "%-8s %5d in the backup, %5d live, %s\n", $1, $2, live[$1], $3 == print_[$1] ? "identical" : "changed since"; delete live[$1] }
  END { for (k in live) printf "%-8s %5d in the backup, %5d live, changed since\n", k, 0, live[k] }
' "$work/live" "$work/backup"
echo "The backup can be restored."
[ -n "$replace" ] || exit 0

echo "This replaces everything on the live site with the backup. Newer changes will not be on the site."
read -rp "Type REPLACE to continue: " answer
[ "$answer" = REPLACE ] || { echo "Nothing was changed."; exit 1; }
old=before_restore_$(date +%Y%m%d_%H%M%S)
admin() { docker compose exec -T db psql -q -U shortlist -d postgres -v ON_ERROR_STOP=1 "$@" < /dev/null; }
admin -c "drop database if exists restored" -c "create database restored"
gunzip -c "$work/backup.sql.gz" | docker compose exec -T db $load -d restored >/dev/null
# Whatever happens next, the site is started again.
trap 'docker compose up -d --wait >/dev/null 2>&1 || true; docker rm -fv $box >/dev/null 2>&1 || true; rm -rf "$work"' EXIT
docker compose stop api worker >/dev/null 2>&1
admin --single-transaction -c "alter database shortlist rename to $old" -c "alter database restored rename to shortlist"
docker compose up -d --wait >/dev/null 2>&1 || { echo "The backup is in place, but the site did not start. The data from before is in the database $old."; exit 1; }
echo "Restored. The data from before is kept in the database $old. When you no longer need it, run:"
echo "  cd $PWD && sudo docker compose exec db dropdb -U shortlist $old"
