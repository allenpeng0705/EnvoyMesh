# Authenticode-sign unsigned binaries in the staged Tauri resources and write
# the Tauri config overlay that signs the app and installer.
#
# Configure with scripts/sign-windows-release.env (see the .example file) or
# the same environment variables. Without a certificate this does nothing.
$ErrorActionPreference = "Stop"

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$Resources = Join-Path $Root "apps\tauri\src-tauri\resources"
$Overlay = Join-Path $Root ".cache\tauri.conf.windows-sign.json"
if (Test-Path $Overlay) { Remove-Item -Force $Overlay }

$settings = @{}
$envFile = Join-Path $PSScriptRoot "sign-windows-release.env"
if (Test-Path $envFile) {
    foreach ($line in Get-Content $envFile) {
        if ($line -match '^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$') {
            $settings[$Matches[1]] = $Matches[2].Trim('"', "'")
        }
    }
}
function Get-Setting([string]$Name) {
    $value = [Environment]::GetEnvironmentVariable($Name)
    if ($value) { return $value }
    return $settings[$Name]
}

$thumbprint = Get-Setting "ENVOYMESH_WINDOWS_CERT_THUMBPRINT"
$pfx = Get-Setting "ENVOYMESH_WINDOWS_CERT"
$timestampUrl = Get-Setting "ENVOYMESH_WINDOWS_TIMESTAMP_URL"
if (-not $timestampUrl) { $timestampUrl = "http://timestamp.digicert.com" }

if (-not $thumbprint -and -not $pfx) {
    Write-Host "  Windows signing: skipped (unsigned installer -- fill scripts\sign-windows-release.env)"
    exit 0
}

if ($thumbprint) {
    $thumbprint = ($thumbprint -replace '[^0-9A-Fa-f]', '').ToUpperInvariant()
    $cert = Get-Item -LiteralPath "Cert:\CurrentUser\My\$thumbprint" -ErrorAction SilentlyContinue
    if (-not $cert) { $cert = Get-Item -LiteralPath "Cert:\LocalMachine\My\$thumbprint" -ErrorAction SilentlyContinue }
    if (-not $cert) {
        Write-Host "  error: Windows signing certificate $thumbprint is not in the certificate store" -ForegroundColor Red
        exit 1
    }
} else {
    if (-not (Test-Path -LiteralPath $pfx)) {
        Write-Host "  error: Windows signing certificate file not found: $pfx" -ForegroundColor Red
        exit 1
    }
    $password = Get-Setting "ENVOYMESH_WINDOWS_CERT_PASSWORD"
    $importArgs = @{ FilePath = $pfx; CertStoreLocation = "Cert:\CurrentUser\My" }
    if ($password) { $importArgs.Password = ConvertTo-SecureString $password -AsPlainText -Force }
    $cert = @(Import-PfxCertificate @importArgs) | Where-Object { $_.HasPrivateKey } | Select-Object -First 1
    if (-not $cert) {
        Write-Host "  error: $pfx has no certificate with a private key" -ForegroundColor Red
        exit 1
    }
}
if (-not $cert.HasPrivateKey) {
    Write-Host "  error: Windows signing certificate $($cert.Thumbprint) has no private key" -ForegroundColor Red
    exit 1
}
Write-Host "  Windows signing: Authenticode enabled ($($cert.Subject))"

function Test-PeFile([string]$Path) {
    $stream = [System.IO.File]::OpenRead($Path)
    try { return ($stream.ReadByte() -eq 0x4D -and $stream.ReadByte() -eq 0x5A) }
    finally { $stream.Dispose() }
}

# Oasis checks its native HTTP helper against a size + sha256 manifest.
function Update-OasisManifest([string]$Path) {
    if ($Path -notmatch '^(.*)\\native-http-transport\\libexec\\oasis-native-http-(.+)\.exe$') { return }
    $manifest = Join-Path $Matches[1] "manifests\native-http-$($Matches[2])-artifact.json"
    if (-not (Test-Path -LiteralPath $manifest)) { return }
    $json = Get-Content -LiteralPath $manifest -Raw | ConvertFrom-Json
    $json.bytes = (Get-Item -LiteralPath $Path).Length
    $json.sha256 = (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
    $utf8NoBom = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText($manifest, ($json | ConvertTo-Json) + "`n", $utf8NoBom)
}

$signed = 0
$binaries = Get-ChildItem -LiteralPath $Resources -Recurse -File -Force -ErrorAction SilentlyContinue |
    Where-Object { $_.Extension -in @(".exe", ".dll", ".node") }
foreach ($file in $binaries) {
    $path = $file.FullName
    if (-not (Test-PeFile $path)) { continue }
    # Authenticode does not recognize the .node extension, so handle addons as .dll.
    $signPath = $path
    if ($file.Extension -ieq ".node") {
        $signPath = "$path.dll"
        Move-Item -LiteralPath $path -Destination $signPath -Force
    }
    $result = $null
    try {
        $existing = Get-AuthenticodeSignature -LiteralPath $signPath
        if (-not $existing.SignerCertificate) {
            if ($file.IsReadOnly) { (Get-Item -LiteralPath $signPath -Force).IsReadOnly = $false }
            $result = Set-AuthenticodeSignature -LiteralPath $signPath -Certificate $cert -HashAlgorithm SHA256 -TimestampServer $timestampUrl
        }
    } finally {
        if ($signPath -ne $path) { Move-Item -LiteralPath $signPath -Destination $path -Force }
    }
    if ($null -eq $result) { continue }
    if (-not $result.SignerCertificate) {
        Write-Host "  error: could not sign ${path}: $($result.StatusMessage)" -ForegroundColor Red
        exit 1
    }
    Update-OasisManifest $path
    $signed++
}
Write-Host "  Signed $signed nested binary file(s) under resources\"

$overlayJson = @{
    bundle = @{
        windows = @{
            certificateThumbprint = $cert.Thumbprint
            digestAlgorithm = "sha256"
            timestampUrl = $timestampUrl
        }
    }
} | ConvertTo-Json -Depth 5
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Overlay) | Out-Null
[System.IO.File]::WriteAllText($Overlay, $overlayJson, (New-Object System.Text.UTF8Encoding $false))
exit 0
