# Updates https://ciphercash.finance to the latest commit on GitHub main.
# Uses the deploy key (~/.ssh/cipher_vps). Build runs as the unprivileged `cipher` user; only the
# service restart needs root. Other sites on the host are not touched.
#
#   pwsh D:\tornado\scripts\vps\update.ps1
param(
  [string]$Hostname = "179.197.81.158",
  [string]$User = "root"
)
$ErrorActionPreference = "Stop"
$key = Join-Path $HOME ".ssh/cipher_vps"

$remote = @'
set -e
cd /opt/cipher/src
T=/opt/cipher/.tools/node_modules/.bin
run() { sudo -u cipher -H env PATH=$T:/usr/local/bin:/usr/bin:/bin NEXT_TELEMETRY_DISABLED=1 CI=true "$@"; }
run git pull --ff-only
run git log -1 --format='deploying %h %s'
run $T/pnpm install --frozen-lockfile --filter "@cipher-protocol/web..."
run $T/pnpm --filter "@cipher-protocol/web..." build
systemctl restart cipher-web.service
sleep 4
systemctl is-active cipher-web.service
curl -s -o /dev/null -w "local check: %{http_code}\n" http://127.0.0.1:3600/
'@

& ssh -i $key -o BatchMode=yes "$User@$Hostname" ($remote -replace "`r", "")
if ($LASTEXITCODE -ne 0) { throw "update failed (exit $LASTEXITCODE)" }
Write-Host "Live: https://ciphercash.finance"
