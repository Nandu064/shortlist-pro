#!/bin/bash
# Run on the Mac. Downloads the latest daily backup from AWS into ShortlistPro/backups.
set -euo pipefail
cd "$(dirname "$0")/.."
# Homebrew's AWS tool needs a newer XML library than this macOS version ships with.
[ -d /opt/homebrew/opt/expat/lib ] && export DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib
export AWS_PAGER="" AWS_REGION=${AWS_REGION:-us-east-2}
BUCKET=$(aws cloudformation describe-stacks --stack-name shortlistpro --query "Stacks[0].Outputs[?OutputKey=='Bucket'].OutputValue" --output text)
# Other files can be there too, so only daily backups count.
latest=$(aws s3 ls "s3://$BUCKET/backups/" | awk '{print $4}' | grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}\.sql\.gz$' | sort | tail -1)
mkdir -p backups && aws s3 cp "s3://$BUCKET/backups/$latest" "backups/$latest"
