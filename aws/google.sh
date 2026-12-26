#!/bin/bash
# Run on the AWS server to turn on Google sign-in: sudo bash /opt/shortlist/aws/google.sh
# The secret is typed here and saved only on this server.
set -euo pipefail
cd /opt/shortlist
read -rp "Google client ID: " id
[[ $id =~ ^[A-Za-z0-9.-]+\.apps\.googleusercontent\.com$ ]] || { echo "That doesn't look like a client ID."; exit 1; }
read -rsp "Google client secret (hidden while you paste): " key; echo
[[ $key =~ ^[A-Za-z0-9_-]{20,}$ ]] || { echo "That doesn't look like a client secret."; exit 1; }
sed -i '/^GOOGLE_CLIENT_/d' .env
printf 'GOOGLE_CLIENT_ID=%s\nGOOGLE_CLIENT_SECRET=%s\n' "$id" "$key" >> .env
docker compose up -d --wait
echo "Google sign-in is on."
