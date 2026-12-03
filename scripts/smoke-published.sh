#!/usr/bin/env bash
set -euo pipefail
mkdir -p artifacts
docker run --rm --user root \
  -v "$PWD:/source:ro" \
  -e N8N_DIAGNOSTICS_ENABLED=false -e N8N_VERSION_NOTIFICATIONS_ENABLED=false -e N8N_TEMPLATES_ENABLED=false \
  --entrypoint sh n8nio/n8n:2.42.3 -ec '
    mkdir -p /home/node/.n8n/nodes
    npm install --prefix /home/node/.n8n/nodes --registry=https://registry.npmjs.org --ignore-scripts --legacy-peer-deps --no-audit --no-fund /source/artifacts/published/package.tgz
    export N8N_USER_FOLDER=/home/node
    n8n import:workflow --input=/source/tests/load-workflow.json
    if n8n execute --id=aceSeedreamSmokeTest >/tmp/execution.log 2>&1; then
      echo "Expected missing credentials before any API call" >&2; exit 1
    fi
    cat /tmp/execution.log
    if grep -Eiq "unrecognized node|unknown node|cannot find module|error loading|failed to load" /tmp/execution.log; then exit 1; fi
    grep -Eiq "credential.*(not set|not found|missing|not configured|not available|required)|no credential|does not have any credentials" /tmp/execution.log
    echo "PASS: exact public npm package loaded and stopped at missing credentials"
  ' > artifacts/published-host-install.log 2>&1
cat artifacts/published-host-install.log
