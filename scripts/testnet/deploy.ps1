# Broadcasts Deploy.s.sol to a public TESTNET using the cipher-deployer keystore (forge prompts for its
# password) and the role addresses from .env.testnet (see create-wallets.ps1).
#
#   pwsh scripts/testnet/deploy.ps1                      # Sepolia
#   pwsh scripts/testnet/deploy.ps1 -Rpc <url>           # another testnet (mainnets are rejected by Deploy.s.sol)
param(
  [string]$Rpc = "https://ethereum-sepolia-rpc.publicnode.com",
  # Explicit fee caps: forge's default (2x the current base fee) stalls when testnet base fees spike.
  # These are caps; the price actually paid is base fee + tip.
  [UInt64]$MaxFeeWei = 100000000,   # 0.1 gwei
  [UInt64]$PriorityFeeWei = 100000
)
$ErrorActionPreference = "Stop"

$repo = Resolve-Path (Join-Path $PSScriptRoot "../..")
$envFile = Join-Path $repo ".env.testnet"
if (-not (Test-Path $envFile)) { throw "Missing .env.testnet - run scripts/testnet/create-wallets.ps1 first" }
foreach ($line in Get-Content $envFile) {
  if ($line -match "^\s*([A-Z_]+)=(0x[0-9a-fA-F]{40})\s*$") { Set-Item "Env:$($Matches[1])" $Matches[2] }
}

# Testnet parameters: 1-day admin delay (the contract minimum), 0.1% fee, small caps.
$env:ADMIN_DELAY = "86400"
$env:FEE_BPS = "10"
$env:NATIVE_MAX_DEPOSIT = "10000000000000000"   # 0.01 ETH
$env:NATIVE_POOL_CAP = "100000000000000000"     # 0.1 ETH
$git = Get-Command git -ErrorAction SilentlyContinue
if ($git) {
  $head = (& git -C $repo rev-parse HEAD 2>$null)
  if ($LASTEXITCODE -eq 0 -and $head) { $env:SOURCE_COMMIT = "0x$head" }
}
if (-not $env:SOURCE_COMMIT) { Write-Host "No git commit found - SOURCE_COMMIT will be recorded as zero." }

$forge = Join-Path $HOME ".foundry/bin/forge.exe"
if (-not (Test-Path $forge)) { $forge = "forge" }

Push-Location $repo
try {
  # --slow: send one transaction at a time and wait for its receipt, so a failure stops the run early.
  & $forge script scripts/foundry/Deploy.s.sol --rpc-url $Rpc --account cipher-deployer --sender $env:DEPLOYER `
    --broadcast --slow --with-gas-price $MaxFeeWei --priority-gas-price $PriorityFeeWei
  if ($LASTEXITCODE -ne 0) { throw "forge script failed (exit $LASTEXITCODE)" }
} finally {
  Pop-Location
}
