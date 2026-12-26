#!/bin/bash
# Run on the Mac, after signing in with "aws login". Creates the server, or updates the app on it.
set -euo pipefail
cd "$(dirname "$0")/.."
# Homebrew's AWS tool needs a newer XML library than this macOS version ships with.
[ -d /opt/homebrew/opt/expat/lib ] && export DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib
export AWS_PAGER="" AWS_REGION=${AWS_REGION:-us-east-2}
STACK=shortlistpro

plan=$(aws freetier get-account-plan-state --region us-east-1 --query accountPlanType --output text)
[ "$plan" = FREE ] || { echo "This account is on the $plan plan, which can be billed. Stopping."; exit 1; }

if ! aws cloudformation describe-stacks --stack-name $STACK >/dev/null 2>&1; then
  echo "Creating the server (about 3 minutes)..."
  aws cloudformation create-stack --stack-name $STACK --template-body file://aws/template.yaml --capabilities CAPABILITY_IAM >/dev/null
fi
aws cloudformation wait stack-create-complete --stack-name $STACK
output() { aws cloudformation describe-stacks --stack-name $STACK --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text; }
BUCKET=$(output Bucket) SERVER=$(output Server) IP=$(output Address)
HOST=${IP//./-}.sslip.io

work=$(mktemp -d) && trap 'rm -rf "$work"' EXIT
COPYFILE_DISABLE=1 tar czf "$work/app.tgz" --exclude '._*' --exclude node_modules --exclude .next --exclude .env --exclude .secret --exclude '*.db' .
aws s3 cp --only-show-errors "$work/app.tgz" "s3://$BUCKET/setup/app.tgz"
aws s3 cp --only-show-errors aws/server.sh "s3://$BUCKET/setup/server.sh"
if ! aws s3 ls "s3://$BUCKET/backups/" >/dev/null 2>&1; then
  echo "Copying your workspace..."
  docker compose exec -T db pg_dump -U shortlist -d shortlist --no-owner > "$work/workspace.sql"
  aws s3 cp --only-show-errors "$work/workspace.sql" "s3://$BUCKET/setup/workspace.sql"
fi

until [ "$(aws ssm describe-instance-information --filters "Key=InstanceIds,Values=$SERVER" --query 'InstanceInformationList[0].PingStatus' --output text)" = Online ]; do sleep 5; done
echo "Installing (about 10 minutes the first time)..."
run="snap list aws-cli >/dev/null 2>&1 || snap install aws-cli --classic; /snap/bin/aws s3 cp --only-show-errors s3://$BUCKET/setup/server.sh /root/server.sh && bash /root/server.sh $BUCKET $HOST"
id=$(aws ssm send-command --instance-ids "$SERVER" --document-name AWS-RunShellScript --parameters "{\"commands\":[\"$run\"],\"executionTimeout\":[\"2400\"]}" --query Command.CommandId --output text)
result() { aws ssm get-command-invocation --command-id "$id" --instance-id "$SERVER" --query "$1" --output text 2>/dev/null; }
while s=$(result Status || echo Pending); [[ $s = Pending || $s = InProgress || $s = Delayed ]]; do sleep 10; done
if [ "$s" != Success ]; then result StandardOutputContent | tail -20; result StandardErrorContent | tail -20; exit 1; fi
echo "ShortlistPro is online: https://$HOST"
