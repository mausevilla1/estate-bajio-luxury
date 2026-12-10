#!/usr/bin/env bash
# Cloudflare Workers Builds production deploy command: bash deploy/praetora-deploy.sh
set -euo pipefail
commit=$(git rev-parse HEAD)
remote_head() {
  git ls-remote --exit-code origin refs/heads/praetora/branding | cut -f1
}
[[ "$(remote_head)" == "$commit" ]] || { echo 'Not the current production commit; no deployment.'; exit 1; }
log=$(mktemp)
trap 'rm -f "$log"' EXIT
NO_COLOR=1 npx --yes wrangler@4.151.1 versions upload --config wrangler.jsonc --keep-vars --tag "git-${commit:0:12}" | tee "$log"
version=$(sed -nE 's/^[[:space:]]*Worker Version ID: ([0-9a-f-]{36})[[:space:]]*$/\1/p' "$log")
[[ "$version" =~ ^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$ ]] || { echo 'Missing unambiguous Worker version ID.'; exit 1; }
[[ "$(remote_head)" == "$commit" ]] || { echo 'A newer production commit exists; no deployment.'; exit 1; }
npx --yes wrangler@4.151.1 versions deploy "$version@100%" --config wrangler.jsonc --yes --message "Git ${commit:0:12} from praetora/branding"
