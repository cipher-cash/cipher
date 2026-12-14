# Installs the CIPHER deploy key (~/.ssh/cipher_vps.pub) on the VPS so deployments can use key-based SSH.
# Run it yourself; it asks for the VPS password once (typed into ssh, never stored).
#
#   pwsh D:\tornado\scripts\vps\install-key.ps1
#   pwsh D:\tornado\scripts\vps\install-key.ps1 -User ubuntu
param(
  [string]$Hostname = "179.197.81.158",
  [string]$User = "root"
)
$ErrorActionPreference = "Stop"

$pub = Join-Path $HOME ".ssh/cipher_vps.pub"
if (-not (Test-Path $pub)) { throw "Missing $pub" }
$key = (Get-Content -Raw $pub).Trim()

Write-Host "Connecting to $User@$Hostname - type the VPS password when asked (nothing is shown while typing)."
$remote = "mkdir -p ~/.ssh && chmod 700 ~/.ssh && touch ~/.ssh/authorized_keys && " +
  "grep -qxF '$key' ~/.ssh/authorized_keys || echo '$key' >> ~/.ssh/authorized_keys; " +
  "chmod 600 ~/.ssh/authorized_keys && echo KEY_INSTALLED"
& ssh -o StrictHostKeyChecking=accept-new -o PreferredAuthentications=password,keyboard-interactive "$User@$Hostname" $remote
if ($LASTEXITCODE -ne 0) { throw "ssh failed (exit $LASTEXITCODE)" }

Write-Host "`nChecking key login..."
& ssh -i (Join-Path $HOME ".ssh/cipher_vps") -o BatchMode=yes "$User@$Hostname" "echo KEY_LOGIN_OK"
if ($LASTEXITCODE -eq 0) {
  Write-Host "`nDone. Tell Claude it worked - and change the VPS password afterwards (run: passwd)."
} else {
  Write-Host "`nKey login still fails. Send Claude the output above."
}
