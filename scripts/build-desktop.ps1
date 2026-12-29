#!/usr/bin/env pwsh
# =============================================================================
# EnvoyMesh Tauri Desktop Builder (Windows / PowerShell)
#
# PowerShell twin of scripts/build-desktop.sh. Builds the native Windows
# installer (NSIS .exe by default; WiX .msi is opt-in) for the Tauri desktop
# app, with OpenClaw gateway + EnvoyMesh Node.js runtime bundled inside.
#
# Feature packaging notes (family network / push / EnvoyGo l10n):
#   - Family network: ships in compiled apps/node + Social UI -- no extra assets.
#   - Relay roster seed (Phase 46E Path C): stage-bundle-node-runtime.ps1 copies
#     repo-root relay-roster.json -> resources\node\relay-roster.json (CN+US hubs
#     for first boot). Homes then poll live relays.
#   - Push (iOS APNs + Android FCM for EnvoyGo): stage-tauri-push-credentials.ps1
#     copies repo-root push-config.json + AuthKey_LKPCR48WHW.p8 +
#     serviceAccountKey.json into resources\node\ after node staging.
#     Default REQUIRE_PUSH_CREDENTIALS=1 -- build fails if those secrets are
#     missing when push-config.json is present. Set
#     $env:REQUIRE_PUSH_CREDENTIALS="0" to allow packaging without push.
#   - EnvoyGo localization is Flutter-only (apps/envoygo) -- not part of this
#     desktop bundle; Social i18n locales are included via npm run social:build.
#
# Usage (from the repo root, in PowerShell):
#   .\scripts\build-desktop.ps1 [-Out <dir>] [-Version <ver>] [-ForceOpenClaw]
#                                [-ForceNodeSidecar] [-SkipTypecheck]
#                                [-SkipMsi[:$false]] [-OpenClawExtensions <filter>]
#                                [-?]
#
# Flags:
#   -Out <dir>               Output directory (default: release\)
#   -Version <ver>            Deprecated -- ignored. Version comes from VERSION /
#                             package.json via sync-version.mjs (kept for scripts
#                             that still pass -Version).
#   -ForceOpenClaw            Force re-stage OpenClaw (normally automatic when
#                             packages\openclaw source stamp changes)
#   -ForceNodeSidecar         Re-download the Node.js sidecar even if it is already
#                             staged at apps\tauri\src-tauri\resources\node-runtime
#   -SkipTypecheck            Skip tsc -b before bundling
#   -SkipMsi                  Default $true -- --bundles nsis (fast; ~2 GB cap).
#                             Pass -SkipMsi:$false for --bundles msi (WiX; no
#                             2 GB cap; light.exe is slow on large trees).
#                             Required when staged resources exceed ~1.8 GB.
#   -OpenClawExtensions <val> Extension filter:
#                             "default" -- EnvoyMesh agent allowlist (envoymesh +
#                               search/agent utils). Omits OpenClaw Diff UI and
#                               all third-party chat channels (Discord/Telegram/...);
#                               Social is the chat UI. Users can install extras
#                               later via Skill Manager.
#                             "all" -- keep every OpenClaw extension
#                             "ext1,ext2" -- custom comma-separated keep list
#                             Default: "default" (also required for NSIS 2 GB cap)
#   -?                        Print this message and exit
#
# Output (copied from Cargo target dir into the repo):
#   release\envoymesh-desktop-{version}-windows-x64.exe   NSIS installer (versioned)
#   release\envoymesh-desktop.exe                         stable mirror URL
#   release\envoymesh-desktop-{version}-windows-x64.msi   WiX MSI (only if -SkipMsi:$false)
#   release\envoymesh-desktop-{version}-windows-x64\       Folder with both
#
# Stable mirror envoymesh-desktop.exe is overwritten each publish. Sites link to
# https://gpt4people.online/EnvoyMesh/envoymesh-desktop.exe (fixed URL across versions).
#
# OpenClaw extensions (aligned with scripts/build-desktop.sh):
#   Default -OpenClawExtensions default matches macOS OPENCLAW_EXTENSIONS=default.
#   Use -OpenClawExtensions all only when you intentionally want the full tree.
#
# envoy-harness staging (Phase 8 -- aligned with scripts/build-desktop.sh):
#   $env:STAGE_ENVOY_HARNESS = "0"   Skip envoy-harness *resources* staging.
#                                   The node still has static imports of
#                                   @envoymesh/envoy-harness{,-adapter,-client,-peer},
#                                   so stage-bundle-node-runtime.ps1 refuses
#                                   unless ENVOYMESH_ALLOW_BROKEN_HARNESS_SKIP=1
#                                   (non-runnable debug bundle). Default: stage.
#   $env:STAGE_ENVOY_HARNESS = "1"   Force a clean rebuild + overwrite. Runs
#                                   `pnpm -F <pkg> clean` (best-effort) then
#                                   `pnpm -F <pkg> build` in the sibling repo.
#                                   The clean step clears .tsbuildinfo + dist/.
#                                   Use after switching sibling-repo branches
#                                   or when you want to be sure the staged
#                                   tree is from-scratch. (Default unset:
#                                   incremental rebuild -- pnpm's tsc skips
#                                   unchanged sources.)
#   $env:ENVOY_HARNESS_DIR  = "..."  Override the sibling monorepo path.
#                                   Default: $Root\..\envoy-harness.
#                                   Stages harness + client + adapter + peer +
#                                   tui into resources\, and wires them into
#                                   resources\node\node_modules\@envoymesh\
#                                   (required for first-launch resolve and
#                                   Terminal -> Envoy).
#   $env:SMOKE_ENVOY_HARNESS = "0"  Skip the post-stage smoke (default 1).
#                                   See scripts\stage-tauri-envoy-harness-bundle.ps1.
#
# Apple review build (opt-in only -- see build-desktop.sh; not supported on Windows).
#
# Slim / Full / default presets (Phase EA -- Pi not bundled by default):
#   default       Uses tauri.conf.json -- OpenClaw + EH (no Kubo; no Pi).
#   -Full         Uses tauri.conf.full.json -- OpenClaw + EH + Kubo (no Pi).
#   -IncludePi / STAGE_PI_BUNDLE=1
#                 Maintainer opt-in: stage resources/pi (not in product confs).
#   -SkipPi       Back-compat no-op (Pi already skipped by default).
#
#   build:win / tauri:build:win -> full (Kubo; Pi omitted)
#   build:win:slim -> default conf (no Kubo; Pi omitted)
#
# Windows code signing (Authenticode):
#   Copy scripts\sign-windows-release.env.example to scripts\sign-windows-release.env
#   and set a certificate thumbprint or .pfx path. Unsigned otherwise.
#
# CI: $env:ENVOYMESH_STAGE_ONLY = "1" stages and verifies resources, then stops.
#
#   Optional Pi terminal needs user-installed CLI, or -IncludePi for a local
#   staged tree + capabilities/default.json allow-pick-directory.
#
# Prerequisites (Windows):
#   * Node.js 22.19+ (https://nodejs.org)
#   * Rust stable (rustup)
#   * Microsoft Visual Studio Build Tools 2022 with the "Desktop development
#     with C++" workload (for the MSVC linker) -- see
#     https://v2.tauri.app/start/prerequisites/
#   * WiX Toolset 3.x (for .msi) -- Tauri downloads it automatically on first
#     `tauri build`, but a system install is faster
#
# Bash twin: scripts/build-desktop.sh (mac/linux cross-compile + native). The
# two MUST stay in sync step-for-step -- when you change one, change the other
# in the same commit.
#
# Tested on:
#   - Windows 10 / 11 with stock PowerShell 5.1
#   - PowerShell 7+ (pwsh)
# =============================================================================

[CmdletBinding()]
param(
    # Output directory (default: release\)
    [string]$Out = "release",

    # Deprecated -- version always comes from sync-version.mjs (VERSION / package.json).
    [string]$Version = "",

    # Re-stage OpenClaw even if already populated
    [switch]$ForceOpenClaw,

    # Re-stage Pi (local coding agent) even if already populated.
    # Pi is a built-in sidecar alongside OpenClaw; see Phase 49.
    [switch]$ForcePi,

    # Phase EA — Pi is optional and not staged by default. -SkipPi is kept
    # for back-compat (no-op; Pi already skipped). Use -IncludePi or
    # STAGE_PI_BUNDLE=1 to stage an optional Pi tree for maintainers.
    [switch]$SkipPi,

    # Maintainer opt-in: stage resources/pi (not listed in tauri confs).
    [switch]$IncludePi,

    # Skip the Pi sidecar prune pass. Default: $false (always prune source
    # maps, TypeScript sources, test files, and cross-platform native
    # prebuilds to keep the Windows installer small). Mirrors the bash
    # twin scripts/stage-tauri-pi-bundle.sh which always prunes.
    # Use -SkipPiPrune only if you've manually curated the staged tree
    # and know what you're doing.
    [switch]$SkipPiPrune,

    # Force the "full" Tauri config preset (tauri.conf.full.json) and fetch
    # Kubo into src-tauri\resources\kubo. Independent of Pi (Phase EA).
    [switch]$Full,

    # Re-download Node sidecar even if already staged
    [switch]$ForceNodeSidecar,

    # Skip tsc -b before bundling
    [switch]$SkipTypecheck,

    # Skip the WiX .msi bundle (default: $true) -- build NSIS .exe only.
    # NSIS has a hard ~2 GB installer cap. When staged resources exceed
    # ~1.8 GB (common once OpenClaw + node + Pi copy on Windows), pass
    # -SkipMsi:$false to build a WiX .msi instead (no 2 GB cap; slower).
    [switch]$SkipMsi = $true,

    # Skip the staged-OpenClaw pnpm prune step. Default: $false (always prune
    # the staged tree's devDependencies -- required to stay under NSIS's 2 GB
    # installer limit). Use -SkipOpenClawPrune only if you've manually
    # curated the staged tree and know what you're doing.
    [switch]$SkipOpenClawPrune,

    # Extension filter for OpenClaw. Controls which extensions are kept in
    # the staged bundle -- the rest are pruned (deleted) to save space.
    #   "default"     EnvoyMesh agent allowlist (no Diff UI / chat channels)
    #   "all"         Keep every extension (no pruning)
    #   "ext1,ext2"   Keep only the named extensions (comma-separated)
    # Default: "default" (Windows NSIS has a 2 GB cap; matches macOS policy)
    [string]$OpenClawExtensions = "default"
)

$ErrorActionPreference = "Stop"

# Root .npmrc carries pnpm-only keys that npm 10+ warns about on every invoke.
# Keep real errors; hush the unknown-project-config noise during packaging.
if (-not $env:NPM_CONFIG_LOGLEVEL) {
    $env:NPM_CONFIG_LOGLEVEL = "error"
}

# -----------------------------------------------------------------------------
# Helpers (mirror the conventions in scripts/bundle.ps1 + scripts/setup.ps1)
# -----------------------------------------------------------------------------

function Write-Step {
    param([string]$Message)
    Write-Host ""
    Write-Host "[$Message]" -ForegroundColor Cyan
}

function Write-Info {
    param([string]$Message)
    Write-Host "  $Message"
}

function Write-Ok {
    param([string]$Message)
    Write-Host "  OK $Message" -ForegroundColor Green
}

function Write-Warn {
    param([string]$Message)
    Write-Host "  ! $Message" -ForegroundColor Yellow
}

function Write-Fail {
    param([string]$Message)
    Write-Host "  X $Message" -ForegroundColor Red
}

# Windows MAX_PATH-safe recursive delete. OpenClaw/Pi nest packages with
# path components that blow past ~260 chars; Remove-Item then throws
# "Could not find a part of the path" mid-tree and leaves a half-deleted
# node_modules. Prefer \\?\ + .NET Directory.Delete; fall back to the
# robocopy /MIR empty-dir trick.
function Remove-TreeWindowsSafe {
    param([Parameter(Mandatory = $true)][string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) { return $true }
    $resolved = (Resolve-Path -LiteralPath $Path).Path
    $long = if ($resolved.StartsWith("\\?\")) { $resolved }
            elseif ($resolved.StartsWith("\\")) { "\\?\UNC\" + $resolved.Substring(2) }
            else { "\\?\" + $resolved }
    try {
        [System.IO.Directory]::Delete($long, $true)
        return -not (Test-Path -LiteralPath $Path)
    } catch { }
    $empty = Join-Path $env:TEMP ("envoymesh-empty-" + [guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Force -Path $empty | Out-Null
    try {
        & cmd.exe /c "robocopy `"$empty`" `"$resolved`" /MIR /R:1 /W:1 /NFL /NDL /NJH /NJS /nc /ns /np >NUL"
        & cmd.exe /c "rmdir /s /q `"$resolved`""
    } finally {
        Remove-Item -LiteralPath $empty -Recurse -Force -ErrorAction SilentlyContinue
    }
    return -not (Test-Path -LiteralPath $Path)
}

# Windows MAX_PATH-safe recursive copy via robocopy.
# OpenClaw dist/extensions/*/node_modules nests paths well past 260 chars;
# PowerShell Copy-Item then throws DirectoryNotFoundException mid-tree.
# *.d.ts / *.map are type-only and never needed at runtime (also the usual
# MAX_PATH offenders under @aws-sdk / @mistralai).
#
# NOTE: Do NOT pass \\?\ prefixes to robocopy -- on many Windows hosts that
# yields exit 16 ("Serious error") even when the source is fine. Rely on
# /XF to drop type-only long names, then prune non-allowlist extensions.
function Copy-TreeWindowsSafe {
    param(
        [Parameter(Mandatory = $true)][string]$Src,
        [Parameter(Mandatory = $true)][string]$Dst,
        [string[]]$ExcludeDirs = @(),
        [string[]]$ExcludeFiles = @("*.d.ts", "*.d.mts", "*.d.cts", "*.map", "*.tsbuildinfo")
    )
    if (-not (Test-Path -LiteralPath $Src)) {
        throw "Copy-TreeWindowsSafe: source missing: $Src"
    }
    $srcAbs = (Resolve-Path -LiteralPath $Src).Path
    $dstAbs = [System.IO.Path]::GetFullPath($Dst)
    if (-not (Test-Path -LiteralPath $dstAbs)) {
        New-Item -ItemType Directory -Force -Path $dstAbs | Out-Null
    }

    $argList = New-Object System.Collections.Generic.List[string]
    [void]$argList.Add($srcAbs)
    [void]$argList.Add($dstAbs)
    [void]$argList.Add("/E")
    [void]$argList.Add("/R:1")
    [void]$argList.Add("/W:1")
    [void]$argList.Add("/NFL")
    [void]$argList.Add("/NDL")
    [void]$argList.Add("/NJH")
    [void]$argList.Add("/NJS")
    [void]$argList.Add("/NP")
    [void]$argList.Add("/XJD")  # skip directory junctions (openclaw self-refs)
    [void]$argList.Add("/XJF")  # skip file symlinks
    if ($ExcludeDirs.Count -gt 0) {
        [void]$argList.Add("/XD")
        foreach ($d in $ExcludeDirs) { [void]$argList.Add($d) }
    }
    if ($ExcludeFiles.Count -gt 0) {
        [void]$argList.Add("/XF")
        foreach ($f in $ExcludeFiles) { [void]$argList.Add($f) }
    }
    & robocopy.exe @($argList.ToArray()) | Out-Null
    $code = $LASTEXITCODE
    # robocopy: 0-7 = success (bit flags); >=8 = failure
    if ($code -ge 8) {
        throw "robocopy failed (exit $code) copying $Src -> $Dst"
    }
    return $true
}

# Materialize node_modules/openclaw/<dir> as a real copy of OpenClawRoot/<dir>.
# Junctions/symlinks are NOT safe for Windows NSIS installers: absolute /J
# targets point at the build machine, and relative /J targets resolve from
# cwd. After install the Social UI stays on "Connecting to EnvoyMesh" because
# OpenClaw's self-ref dist is missing. Real copies survive packaging.
function Set-OpenClawNmDirLink {
    param(
        [Parameter(Mandatory = $true)][string]$LinkPath,
        [Parameter(Mandatory = $true)][string]$TargetAbsolute
    )
    $TargetAbsolute = [System.IO.Path]::GetFullPath($TargetAbsolute)
    if (-not (Test-Path -LiteralPath $TargetAbsolute)) {
        Write-Warn "Set-OpenClawNmDirLink: target missing: $TargetAbsolute"
        return $false
    }
    if (Test-Path -LiteralPath $LinkPath) {
        Remove-TreeWindowsSafe $LinkPath | Out-Null
    }
    $parent = Split-Path -Parent $LinkPath
    if (-not (Test-Path -LiteralPath $parent)) {
        New-Item -ItemType Directory -Force -Path $parent | Out-Null
    }
    try {
        Copy-TreeWindowsSafe -Src $TargetAbsolute -Dst $LinkPath | Out-Null
        if (Test-Path -LiteralPath $LinkPath) { return $true }
    } catch {
        Write-Warn "Copy-TreeWindowsSafe failed for $LinkPath : $($_.Exception.Message)"
    }
    return $false
}

function Ensure-OpenClawSelfReference {
    param([Parameter(Mandatory = $true)][string]$OpenClawRoot)
    $OpenClawRoot = [System.IO.Path]::GetFullPath($OpenClawRoot)
    $selfRefDir = Join-Path $OpenClawRoot "node_modules\openclaw"
    $selfRefPath = Join-Path $selfRefDir "package.json"
    New-Item -ItemType Directory -Force -Path $selfRefDir | Out-Null
    $rootPkg = Join-Path $OpenClawRoot "package.json"
    if ((Test-Path $rootPkg) -and -not (Test-Path -LiteralPath $selfRefPath -PathType Leaf)) {
        if (Test-Path -LiteralPath $selfRefPath) { Remove-Item -Force -LiteralPath $selfRefPath -ErrorAction SilentlyContinue }
        Copy-Item -Force $rootPkg $selfRefPath
    }
    $rootMjs = Join-Path $OpenClawRoot "openclaw.mjs"
    $selfRefMjs = Join-Path $selfRefDir "openclaw.mjs"
    if ((Test-Path $rootMjs) -and -not (Test-Path -LiteralPath $selfRefMjs -PathType Leaf)) {
        if (Test-Path -LiteralPath $selfRefMjs) { Remove-Item -Force -LiteralPath $selfRefMjs -ErrorAction SilentlyContinue }
        Copy-Item -Force $rootMjs $selfRefMjs
    }
    foreach ($top in @("dist", "extensions", "skills")) {
        $rootTop = Join-Path $OpenClawRoot $top
        if (-not (Test-Path $rootTop)) { continue }
        $destTop = Join-Path $selfRefDir $top
        # Re-materialize when missing or when a prior junction/symlink is present.
        $needCopy = $true
        if (Test-Path -LiteralPath $destTop) {
            $item = Get-Item -LiteralPath $destTop -Force
            $isReparse = [bool]($item.Attributes -band [IO.FileAttributes]::ReparsePoint)
            if (-not $isReparse -and ($top -ne "dist" -or (Test-Path (Join-Path $destTop "entry.js")) -or (Test-Path (Join-Path $destTop "config\config.js")))) {
                $needCopy = $false
            }
        }
        if (-not $needCopy) { continue }
        $ok = Set-OpenClawNmDirLink -LinkPath $destTop -TargetAbsolute $rootTop
        if (-not $ok) {
            Write-Fail "OpenClaw self-ref copy missing for $top (Tauri/NSIS need a real node_modules\openclaw\$top)."
            exit 1
        }
    }
    $distLink = Join-Path $selfRefDir "dist"
    if (-not (Test-Path -LiteralPath $distLink)) {
        Write-Fail "node_modules\openclaw\dist is missing after materialize"
        exit 1
    }
    # EnvoyAI browses with Oasis. Never ship the Chromium browser plugin.
    foreach ($ocRoot in @($OpenClawRoot, $selfRefDir)) {
        foreach ($extDir in @("extensions", "dist\extensions", "dist-runtime\extensions")) {
            $browserDir = Join-Path $ocRoot "$extDir\browser"
            if (-not (Remove-TreeWindowsSafe $browserDir)) {
                Write-Fail "could not remove OpenClaw Chromium browser plugin at $browserDir"
                exit 1
            }
        }
    }
    Write-Info "OpenClaw node_modules\openclaw self-ref materialized (real copies for NSIS)"
}

# True when packages/openclaw/dist looks like a real gateway build (not our
# bootstrap stub). Newer OpenClaw refuses to rebuild while nested under
# EnvoyMesh's root node_modules ("Declaration input escapes checkout").
function Test-OpenClawDistUsable {
    param([Parameter(Mandatory = $true)][string]$Root)
    $entry = Join-Path $Root "dist\entry.js"
    $cfg = Join-Path $Root "dist\config\config.js"
    if (-not (Test-Path -LiteralPath $entry)) { return $false }
    if (-not (Test-Path -LiteralPath $cfg)) { return $false }
    try {
        $text = Get-Content -LiteralPath $entry -Raw -ErrorAction Stop
    } catch { return $false }
    if ($text -match "EnvoyMesh bootstrap|from\s+[`"'].*src/cli/run-main") {
        return $false
    }
    return $true
}

function Write-OpenClawNestedBuildHelp {
    $sibling = Join-Path (Split-Path -Parent $RepoRoot) "openclaw"
    Write-Info "  Newer OpenClaw builds refuse packages\openclaw while EnvoyMesh has a root node_modules"
    Write-Info "  (error: Declaration input escapes checkout / nested inside another install)."
    Write-Info "  Build OpenClaw in a SIBLING checkout, then copy dist back:"
    Write-Info "    git clone --depth 1 https://github.com/openclaw/openclaw.git $sibling"
    Write-Info "    cd $sibling"
    Write-Info "    pnpm install"
    Write-Info "    pnpm run build"
    Write-Info "    robocopy $sibling\dist $RepoRoot\packages\openclaw\dist /MIR"
    Write-Info "    if (Test-Path $sibling\dist-runtime) { robocopy $sibling\dist-runtime $RepoRoot\packages\openclaw\dist-runtime /E }"
    Write-Info "  Or copy packages\openclaw\dist (+ dist-runtime) from a PC that already built OK."
    Write-Info "  Then: .\scripts\build-desktop.ps1 -ForceOpenClaw"
}

# Build OpenClaw outside EnvoyMesh (sibling dir), then copy dist/ back into
# packages\openclaw. Returns $true when packages\openclaw\dist is usable.
function Invoke-OpenClawSiblingBuild {
    param(
        [Parameter(Mandatory = $true)][string]$DestOpenClawSrc
    )
    $sibling = $env:ENVOYMESH_OPENCLAW_BUILD_DIR
    if ([string]::IsNullOrWhiteSpace($sibling)) {
        $sibling = Join-Path (Split-Path -Parent $RepoRoot) "openclaw"
    }
    $repoUrl = "https://github.com/openclaw/openclaw.git"
    Write-Info "Building OpenClaw in isolated sibling: $sibling"
    Write-Info "  (override with `$env:ENVOYMESH_OPENCLAW_BUILD_DIR)"

    if (-not (Test-Path (Join-Path $sibling "package.json"))) {
        $parent = Split-Path -Parent $sibling
        if (-not (Test-Path $parent)) {
            New-Item -ItemType Directory -Force -Path $parent | Out-Null
        }
        if (Test-Path $sibling) {
            Write-Fail "Sibling path exists but is not an OpenClaw checkout: $sibling"
            return $false
        }
        # Build the same commit that packages\openclaw is on.
        $prevEap = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        $commit = "$(& git -C $DestOpenClawSrc rev-parse HEAD 2>$null)".Trim()
        if ($LASTEXITCODE -ne 0 -or -not (Test-Path (Join-Path $DestOpenClawSrc ".git"))) {
            $commit = (Get-Content (Join-Path $PSScriptRoot "openclaw.pin") -Raw).Trim()
        }
        Write-Info "Fetching OpenClaw $commit (depth 1)..."
        New-Item -ItemType Directory -Force -Path $sibling | Out-Null
        & git -C $sibling init -q 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) { & git -C $sibling remote add origin $repoUrl 2>&1 | Out-Null }
        if ($LASTEXITCODE -eq 0) { & git -C $sibling fetch -q --depth 1 origin $commit 2>&1 | Out-Null }
        if ($LASTEXITCODE -eq 0) { & git -C $sibling checkout -q --detach FETCH_HEAD 2>&1 | Out-Null }
        $fetchExit = $LASTEXITCODE
        $ErrorActionPreference = $prevEap
        if ($fetchExit -ne 0 -or -not (Test-Path (Join-Path $sibling "package.json"))) {
            Remove-Item -Recurse -Force $sibling -ErrorAction SilentlyContinue
            Write-Fail "git fetch failed for $repoUrl@$commit -> $sibling"
            return $false
        }
    }

    Push-Location $sibling
    try {
        Write-Info "Sibling pnpm install (may take several minutes)..."
        & pnpm.cmd install --no-frozen-lockfile --reporter=append-only
        if ($LASTEXITCODE -ne 0) {
            Write-Fail "Sibling pnpm install failed (exit $LASTEXITCODE) in $sibling"
            return $false
        }
        Write-Info "Sibling pnpm run build..."
        & pnpm.cmd run build
        if ($LASTEXITCODE -ne 0) {
            Write-Fail "Sibling pnpm run build failed (exit $LASTEXITCODE) in $sibling"
            return $false
        }
    } finally {
        Pop-Location
    }

    if (-not (Test-OpenClawDistUsable $sibling)) {
        Write-Fail "Sibling build finished but $sibling\dist is still not usable"
        return $false
    }

    $srcDist = Join-Path $sibling "dist"
    $dstDist = Join-Path $DestOpenClawSrc "dist"
    Write-Info "Copying sibling dist\ -> packages\openclaw\dist\"
    if (Test-Path $dstDist) { Remove-TreeWindowsSafe $dstDist | Out-Null }
    try {
        Copy-TreeWindowsSafe -Src $srcDist -Dst $dstDist -ExcludeFiles @("*.d.ts", "*.d.mts", "*.d.cts", "*.map", "*.tsbuildinfo") | Out-Null
    } catch {
        # dist is required at runtime; fall back to full copy without type excludes
        Write-Warn "Filtered dist copy failed ($($_.Exception.Message)); retrying without excludes..."
        if (Test-Path $dstDist) { Remove-TreeWindowsSafe $dstDist | Out-Null }
        Copy-TreeWindowsSafe -Src $srcDist -Dst $dstDist -ExcludeFiles @() | Out-Null
    }

    $srcRt = Join-Path $sibling "dist-runtime"
    if (Test-Path $srcRt) {
        $dstRt = Join-Path $DestOpenClawSrc "dist-runtime"
        Write-Info "Copying sibling dist-runtime\ -> packages\openclaw\dist-runtime\"
        if (Test-Path $dstRt) { Remove-TreeWindowsSafe $dstRt | Out-Null }
        Copy-TreeWindowsSafe -Src $srcRt -Dst $dstRt -ExcludeFiles @() | Out-Null
    }

    if (-not (Test-OpenClawDistUsable $DestOpenClawSrc)) {
        Write-Fail "Copied sibling dist but packages\openclaw\dist is still not usable"
        return $false
    }
    Write-Ok "OpenClaw dist ready from sibling build"
    return $true
}

# Built-in allowlist: envoy channel + agent utils + web search providers.
# Excludes OpenClaw Diff UI and all third-party chat/IM channels (Social is chat).
$script:OpenClawDefaultAllowlist = @(
    "envoymesh", "device-pair", "webhooks", "policy",
    "file-transfer", "openshell",
    "memory-wiki", "active-memory", "llm-task", "canvas",
    "duckduckgo", "brave", "exa", "firecrawl", "google", "xai",
    "moonshot", "minimax", "ollama", "perplexity", "searxng", "tavily"
)

# Resolve the extension filter into an allowlist (array of extension names to
# keep). Returns $null when all extensions should be kept (no pruning).
function Resolve-OpenClawExtAllowlist {
    param([string]$Filter)
    switch ($Filter) {
        "default" { return $script:OpenClawDefaultAllowlist }
        "all"     { return $null }
        default   {
            # Treat as comma-separated list of extension names to keep
            return ($Filter -split "," | ForEach-Object { $_.Trim() })
        }
    }
}

# Compile OpenClawExtension into $OpenClawRoot\extensions\envoymesh and mirror
# into dist/extensions + dist-runtime/extensions (plugin discovery roots).
# Returns $true on success. Used by full stage and by reuse-path self-heal.
function Install-EnvoyMeshOpenClawExtension {
    param(
        [Parameter(Mandatory = $true)][string]$OpenClawRoot,
        [Parameter(Mandatory = $true)][string]$ExtensionSrc
    )
    if (-not (Test-Path $ExtensionSrc)) {
        Write-Warn "OpenClawExtension source missing at $ExtensionSrc"
        return $false
    }
    $extDst = Join-Path $OpenClawRoot "extensions\envoymesh"
    New-Item -ItemType Directory -Force -Path (Join-Path $OpenClawRoot "extensions") | Out-Null
    if (Test-Path $extDst) { Remove-Item -Recurse -Force $extDst }
    Copy-Item -Recurse -Force $ExtensionSrc $extDst
    if (Test-Path (Join-Path $extDst "node_modules")) {
        Remove-Item -Recurse -Force (Join-Path $extDst "node_modules")
    }

    Write-Info "Compiling EnvoyMesh extension (.ts -> .js)..."
    $compileError = $null
    Push-Location $extDst
    try {
        $topTs = @(Get-ChildItem -Path "." -Filter "*.ts" -File -ErrorAction SilentlyContinue)
        if ($topTs.Count -gt 0) {
            & npx esbuild ($topTs.FullName) `
                --bundle=false --format=esm --platform=node `
                --outdir=. --out-extension:.js=.js --allow-overwrite
            if ($LASTEXITCODE -ne 0) { $compileError = "esbuild top-level failed (exit $LASTEXITCODE)" }
        }
        $srcDir = Join-Path $extDst "src"
        if (Test-Path $srcDir) {
            Get-ChildItem -Path $srcDir -Filter "*.ts" -File -ErrorAction SilentlyContinue | ForEach-Object {
                if ($_.Name -match '\.test\.ts$') { return }
                & npx esbuild $_.FullName `
                    --bundle=false --format=esm --platform=node `
                    --outdir=src --out-extension:.js=.js --allow-overwrite
                if ($LASTEXITCODE -ne 0 -and -not $compileError) {
                    $compileError = "esbuild src/$($_.Name) failed (exit $LASTEXITCODE)"
                }
            }
        }
    } finally { Pop-Location }

    if ($compileError) {
        Write-Warn "Extension compilation issue: $compileError"
    }
    if (-not (Test-Path (Join-Path $extDst "index.js"))) {
        Write-Warn "EnvoyMesh extension index.js not produced under $extDst"
        return $false
    }

    # Mirror into plugin discovery roots (skip the source extensions/ itself).
    # Always ensure dist/extensions exists -- OpenClaw prefers that discovery root.
    foreach ($distExtDir in @(
        (Join-Path $OpenClawRoot "dist\extensions"),
        (Join-Path $OpenClawRoot "dist-runtime\extensions")
    )) {
        # dist-runtime is optional; dist/extensions is required for verify + discovery.
        if ($distExtDir -match "dist-runtime" -and -not (Test-Path (Split-Path $distExtDir -Parent))) {
            continue
        }
        New-Item -ItemType Directory -Force -Path $distExtDir | Out-Null
        $envExtDst = Join-Path $distExtDir "envoymesh"
        if (Test-Path $envExtDst) { Remove-Item -Recurse -Force $envExtDst }
        Copy-Item -Recurse -Force $extDst $envExtDst
        Get-ChildItem -Path $envExtDst -Filter "*.ts" -Recurse -ErrorAction SilentlyContinue |
            Remove-Item -Force -ErrorAction SilentlyContinue
        $pkgJson = Join-Path $envExtDst "package.json"
        if (Test-Path $pkgJson) {
            # UTF-8 without BOM -- PS 5.1 -Encoding UTF8 breaks OpenClaw JSON.parse.
            $content = Get-Content -Path $pkgJson -Raw -Encoding UTF8
            $content = $content -replace '"\.\/index\.ts"', '"./index.js"'
            $content = $content -replace '"\.\/setup-entry\.ts"', '"./setup-entry.js"'
            $utf8NoBom = New-Object System.Text.UTF8Encoding $false
            [System.IO.File]::WriteAllText($pkgJson, $content.TrimEnd() + "`n", $utf8NoBom)
        }
    }
    # Also rewrite package.json in extensions/envoymesh for runtime (no tsx).
    $rootPkg = Join-Path $extDst "package.json"
    if (Test-Path $rootPkg) {
        $content = Get-Content -Path $rootPkg -Raw -Encoding UTF8
        $content = $content -replace '"\.\/index\.ts"', '"./index.js"'
        $content = $content -replace '"\.\/setup-entry\.ts"', '"./setup-entry.js"'
        Set-Content -Path $rootPkg -Value $content -Encoding UTF8 -NoNewline
    }
    Write-Ok "EnvoyMesh extension installed under $OpenClawRoot\extensions\envoymesh"
    return $true
}

function Require-Command {
    param([string]$Name)
    $cmd = Get-Command $Name -ErrorAction SilentlyContinue
    if (-not $cmd) {
        Write-Fail "$Name not found in PATH. Install $Name and re-run."
        throw "$Name-missing"
    }
    return $cmd
}

# Source vcvars64.bat from a Visual Studio install so cl.exe / link.exe / the
# Windows SDK are on PATH and INCLUDE / LIB are set. By design, VS Build Tools
# does NOT add MSVC to the global PATH -- Microsoft expects you to use a
# Developer Command Prompt. We auto-detect any VS install (Build Tools, Community,
# Professional, Enterprise) and pull its env vars into the current process.
#
# No-op if cl.exe is already on PATH (e.g. user is in a Developer Command Prompt).
function Import-VcVarsIfNeeded {
    if (Get-Command "cl.exe" -ErrorAction SilentlyContinue) {
        return  # already in a VS dev environment
    }
    # vswhere.exe ships with the VS Installer and is the supported way to find
    # any VS install on the box. Default path: C:\Program Files (x86)\Microsoft
    # Visual Studio\Installer\vswhere.exe
    $vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
    if (-not (Test-Path $vswhere)) {
        return  # no VS Installer, no MSVC install possible -- let the build fail with a clear error
    }
    $installPath = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath 2>$null
    if (-not $installPath) {
        return  # VS Installer present but no MSVC workload installed -- build will fail loudly below
    }
    $vcvars = Join-Path $installPath "VC\Auxiliary\Build\vcvars64.bat"
    if (-not (Test-Path $vcvars)) {
        return
    }
    # Source the .bat and harvest its env vars into the current process.
    # cmd /c "... && set" prints the final env, which we parse and apply.
    Write-Info "Sourcing MSVC env from $vcvars"
    $envLines = & cmd.exe /c "`"$vcvars`" >NUL && set" 2>$null
    foreach ($line in $envLines) {
        if ($line -match '^([A-Za-z_][A-Za-z0-9_()]*)=(.*)$') {
            [System.Environment]::SetEnvironmentVariable($matches[1], $matches[2], 'Process')
        }
    }
    if (Get-Command "cl.exe" -ErrorAction SilentlyContinue) {
        Write-Info "MSVC env active: cl.exe is now reachable"
    } else {
        Write-Warn "Sourced $vcvars but cl.exe is still not reachable -- the C++ workload may not be installed"
    }
}

# Invoke a bash script from this Windows host. The scripts/*.sh in this
# repo are committed with CRLF line endings and assume their own path
# via `$(dirname "$0")/..` -- both break when invoked from a WSL bash
# that sees a Windows path. To make a single .sh file run on Windows
# without changing every file, we:
#   1. Copy the script to %TEMP% with \r stripped (LF)
#   2. Rewrite its ROOT computation with a hardcoded WSL path so $0
#      doesn't matter
#   3. Invoke via `bash.exe <wsl-path>` (the default `bash` on Windows is
#      the WSL launcher; WSL needs /mnt/<drive>/... paths, not D:\...)
#   4. Swap $ErrorActionPreference to Continue around the call so the
#      WSL launcher's stderr noise (e.g. "WSL in NAT mode does not
#      support localhost proxies") doesn't terminate this script under
#      the top-level `$ErrorActionPreference = "Stop"`.
function Invoke-BashScript {
    param(
        [Parameter(Mandatory = $true)][string]$ScriptPath
    )
    if (-not (Test-Path $ScriptPath)) {
        Write-Fail "bash script missing: $ScriptPath"
        exit 1
    }
    $tmpBase = [System.IO.Path]::GetFileNameWithoutExtension($ScriptPath)
    $tmpLf = Join-Path ([System.IO.Path]::GetTempPath()) ("$tmpBase-lf-$([guid]::NewGuid().ToString('N')).sh")
    $origDir = Split-Path -Parent $ScriptPath
    $repoRoot = Split-Path -Parent $origDir

    $content = Get-Content -Path $ScriptPath -Raw
    $content = $content -replace "`r`n", "`n"
    $wslRepoRoot = $repoRoot -replace '^([A-Za-z]):', '/mnt/$1' -replace '\\', '/'
    $wslRepoRoot = $wslRepoRoot.Substring(0, 5) + $wslRepoRoot.Substring(5, 1).ToLower() + $wslRepoRoot.Substring(6)
    $content = $content.Replace('ROOT="$(cd "$(dirname "$0")/.." && pwd)"', "ROOT=`"$wslRepoRoot`"")
    [System.IO.File]::WriteAllText($tmpLf, $content, [System.Text.UTF8Encoding]::new($false))

    $wslPath = $tmpLf -replace '^([A-Za-z]):', '/mnt/$1' -replace '\\', '/'
    $wslPath = $wslPath.Substring(0, 5) + $wslPath.Substring(5, 1).ToLower() + $wslPath.Substring(6)

    # Swap EAP: the top-level script has Stop, but the WSL launcher
    # writes a benign localhost-proxy warning to stderr on every call
    # (regardless of whether the script succeeds) and that trips Stop
    # here, terminating the build before we can read the script's exit
    # code. Continue lets the warning pass and the helper return the
    # real exit code below.
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & bash.exe $wslPath 2>&1 | Out-Null
    } finally {
        $ErrorActionPreference = $prevEap
    }
    $exit = $LASTEXITCODE
    Remove-Item -LiteralPath $tmpLf -ErrorAction SilentlyContinue
    return $exit
}

function Invoke-ExternalQuiet {
    param(
        [string]$Exe,
        # CONSUME THE REST: anything after `$Exe` on the call site flows
        # here. This MUST be the last param before any switches.
        [Parameter(ValueFromRemainingArguments = $true)][string[]]$ToolArgs,
        # Stream output live to the console as well as the log. Off by
        # default for short ops; on for the Tauri build so the user can
        # see what stage actually failed.
        [switch]$Stream
    )
    # Lines from the tail of the log to show on failure. Hardcoded (was
    # an `[int]$TailLines` param, but PowerShell's positional binding
    # consumes the second positional ("run" in `npm run typecheck`) into
    # the int param BEFORE the ValueFromRemainingArguments param above
    # can collect the rest -- `npm run typecheck` blew up with
    # "Cannot convert value 'run' to type 'System.Int32'"). Override
    # with $env:ENVOYMESH_TAIL_LINES if you need a different depth.
    $TailLines = 100
    if ($env:ENVOYMESH_TAIL_LINES -and $env:ENVOYMESH_TAIL_LINES -match '^\d+$') {
        $TailLines = [int]$env:ENVOYMESH_TAIL_LINES
    }
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "SilentlyContinue"
    # Capture every byte (stdout + stderr) to a log so we can tail it on
    # failure. The log lives under the repo's scripts/build-logs/ dir (not
    # $env:TEMP) -- TEMP logs were hard to find and the path was getting
    # lost across PowerShell sessions.
    #
    # CAPTURE STRATEGY: PowerShell's call operator `&` correctly handles
    # .cmd shims (npx, npm, tsc) which Start-Process cannot launch directly
    # ("%1 is not a valid Win32 application"). So we always use `& $Exe`.
    #
    # For OUTPUT capture, the `*> $log` and `2>&1 | Tee-Object` forms silently
    # drop output from native processes that write via direct console buffer
    # I/O (cargo progress bars, makensis, ANSI escapes) on PowerShell 5.1.
    # The only reliable cross-version capture is `cmd /c "..." > file 2>&1`,
    # which delegates to cmd.exe's redirect (kernel-level file handles).
    # We use cmd /c for the actual work and PowerShell's `&` only to launch
    # cmd.exe itself.
    $logDir = Join-Path $PSScriptRoot "..\build-logs"
    if (-not (Test-Path $logDir)) {
        New-Item -ItemType Directory -Force -Path $logDir | Out-Null
    }
    $logName = "envoymesh-build-$([guid]::NewGuid()).log"
    $logPath = Join-Path $logDir $logName
    # Pre-create the log so the path always exists even if the command
    # writes zero bytes (helps with "missing log file" reports).
    $logPath = (Resolve-Path -LiteralPath (New-Item -ItemType File -Path $logPath -Force).FullName).Path
    $exit = 0
    try {
        # Build a cmd.exe invocation that runs $Exe with all args, redirecting
        # both stdout and stderr to the log file. The inner quoting protects
        # args containing spaces or special chars.
        # Quote the exe path if it contains spaces (e.g. "C:\Program Files\...").
        $exeForCmd = if ($Exe -match '\s') { "`"$Exe`"" } else { $Exe }
        # Each arg: quote if it contains spaces. Pass through otherwise.
        # We do NOT escape cmd metacharacters here -- these are build-tool
        # args (paths, flags) that don't contain & | < > etc.
        $quotedArgs = ($ToolArgs | ForEach-Object {
            if ($_ -match '\s') { "`"$_`"" } else { "$_" }
        }) -join ' '
        $cmdLine = "$exeForCmd $quotedArgs"
        if ($Stream) {
            # Stream live to console AND capture to file. We use cmd /c with
            # the redirect, but first print the command being run so the
            # user knows what's happening. cmd /c output goes to the file;
            # we read the file periodically would be ideal but complex.
            # Simpler: just run with `&` for the streaming case (user sees
            # progress) and let the empty-log fallback (below) catch
            # swallowed output.
            & $Exe @ToolArgs 2>&1 | ForEach-Object {
                $line = if ($_ -is [System.Management.Automation.ErrorRecord]) {
                    $_.Exception.Message
                } else {
                    [string]$_
                }
                Write-Host $line
                Add-Content -LiteralPath $logPath -Value $line -ErrorAction SilentlyContinue
            }
            $exit = $LASTEXITCODE
            # Fallback: if pipeline produced empty log AND command failed,
            # the child used direct console writes. Re-run via cmd /c with
            # kernel redirect to capture everything. cmd.exe is always a
            # real .exe so Start-Process issues don't apply.
            if ($exit -ne 0 -and -not (Get-Content $logPath -ErrorAction SilentlyContinue)) {
                Write-Host "    (first-pass capture was empty -- re-running via cmd /c to capture direct console output)" -ForegroundColor DarkGray
                & cmd.exe /c "$cmdLine > `"$logPath`" 2>&1"
                $exit = $LASTEXITCODE
            }
        } else {
            # Quiet: cmd /c with redirect only, no console output.
            & cmd.exe /c "$cmdLine > `"$logPath`" 2>&1"
            $exit = $LASTEXITCODE
        }
        if ($exit -ne 0) {
            $cmdDesc = if ($ToolArgs.Count -gt 0) { "$Exe $($ToolArgs -join ' ')" } else { $Exe }
            $lines = @(Get-Content $logPath -ErrorAction SilentlyContinue)
            $lineCount = $lines.Count
            Write-Host ""
            Write-Host "    --- $cmdDesc failed (exit $exit) ---" -ForegroundColor DarkGray
            if ($lineCount -gt 0) {
                $shown = [Math]::Min($TailLines, $lineCount)
                Write-Host "    --- Last $shown of $lineCount lines from $logPath ---" -ForegroundColor DarkGray
                $lines | Select-Object -Last $shown | ForEach-Object {
                    Write-Host "      $_" -ForegroundColor DarkGray
                }
            } else {
                Write-Host "    --- (no captured output -- the command was silent, or its output went elsewhere) ---" -ForegroundColor DarkGray
                Write-Host "    --- Try running it directly to see live output: ---" -ForegroundColor DarkGray
                Write-Host "    ---   $cmdDesc ---" -ForegroundColor DarkGray
            }
            Write-Host "    --- Full log preserved at: $logPath ---" -ForegroundColor DarkGray
            Write-Host "    --- end ---" -ForegroundColor DarkGray
            Write-Host ""
        }
        return $exit
    } finally {
        $ErrorActionPreference = $prevEap
        # Only delete the log on success. On failure, the operator needs the
        # full log to diagnose -- this is the single most useful thing we can
        # leave behind. The next successful run gets a fresh log.
        if ($exit -eq 0) {
            Remove-Item $logPath -ErrorAction SilentlyContinue
        }
    }
}

# -----------------------------------------------------------------------------
# Resolve repo root (works even if cwd is somewhere else when invoking).
# -----------------------------------------------------------------------------

if (-not $PSScriptRoot) {
    Write-Host "  X `$PSScriptRoot is empty -- run as: .\scripts\build-desktop.ps1" -ForegroundColor Red
    exit 1
}
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $RepoRoot

$VersionOverrideRequested = $PSBoundParameters.ContainsKey('Version')

# Keep @envoymesh/* dependency pins in lockstep with VERSION. Stale pins
# (e.g. "0.1.0" while packages are 0.2.1) make npm fetch the public registry
# and fail with E404 on private workspace packages.
Write-Info "Syncing workspace package versions..."
node (Join-Path $RepoRoot "scripts\sync-version.mjs")
if ($LASTEXITCODE -ne 0) {
    Write-Fail "scripts/sync-version.mjs failed"
    exit 1
}

$TauriAppDir = Join-Path $RepoRoot "apps/tauri"
$TauriSrcDir = Join-Path $TauriAppDir "src-tauri"
$TauriResources = Join-Path $TauriSrcDir "resources"
$TauriTarget = Join-Path $TauriSrcDir "target"
$SocialDist = Join-Path $RepoRoot "apps/social/src/dist/index.html"

try {
    $Version = (node -p "require('./package.json').version" 2>$null)
    if (-not $Version) { $Version = "dev" }
} catch {
    $Version = "dev"
}
if ($VersionOverrideRequested -and $PSBoundParameters['Version'] -and $PSBoundParameters['Version'] -ne $Version) {
    Write-Warn "-Version $($PSBoundParameters['Version']) ignored -- using synced version $Version from package.json."
}

Write-Host "============================================"
Write-Host "  EnvoyMesh Desktop Builder (PowerShell)" -ForegroundColor Cyan
Write-Host "  Repo: $RepoRoot"
Write-Host "  Version: $Version"
Write-Host "============================================"
Write-Host ""

# -----------------------------------------------------------------------------
# Step 1: Stage sidecars (Node.js, OpenClaw, EnvoyMesh node)
# -----------------------------------------------------------------------------

Write-Step "1/5  Staging sidecars..."

# Fail-closed: sharp's Windows native must be present before we stage the
# node runtime. Missing @img/sharp-win32-x64 used to ship a broken EXE that
# crashed on first launch ("Could not load the sharp module using win32-x64").
Write-Info "Ensuring sharp platform natives for this host..."
$sharpOs = "win32"
# Prefer PROCESSOR_ARCHITECTURE -- RuntimeInformation.ProcessArchitecture.ToString()
# throws "You cannot call a method on a null-valued expression" on some
# Windows PowerShell 5.1 / older .NET Framework hosts.
$sharpCpu = "x64"
$procArch = [string]$env:PROCESSOR_ARCHITECTURE
$procArchWow = [string]$env:PROCESSOR_ARCHITEW6432
if ($procArch -match 'ARM64' -or $procArchWow -match 'ARM64') {
    $sharpCpu = "arm64"
}
$sharpPlat = "@img/sharp-$sharpOs-$sharpCpu"
$sharpPlatRel = Join-Path "@img" "sharp-$sharpOs-$sharpCpu"
$sharpCandidates = @(
    (Join-Path $RepoRoot (Join-Path "node_modules" $sharpPlatRel)),
    (Join-Path $RepoRoot (Join-Path "apps\node\node_modules" $sharpPlatRel))
)
$sharpPlatPath = $sharpCandidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $sharpPlatPath) {
    Write-Info "  $sharpPlat missing -- running: npm install --os=$sharpOs --cpu=$sharpCpu --include=optional sharp"
    Push-Location $RepoRoot
    try {
        & npm install --os=$sharpOs --cpu=$sharpCpu --include=optional sharp
        if ($LASTEXITCODE -ne 0) {
            Write-Fail "npm install sharp failed -- image features need the win32 native"
            exit 1
        }
    } finally { Pop-Location }
    $sharpPlatPath = $sharpCandidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
}
if (-not $sharpPlatPath) {
    Write-Fail "$sharpPlat still missing after npm install. Aborting -- a Windows EXE without it crashes at boot."
    exit 1
}
Write-Ok "sharp platform native present ($sharpPlat)"

Write-Info "Building workspace packages..."

$nodeDistEntry = Join-Path $RepoRoot "apps/node/dist/src/index.js"

# Peer harness must resolve BEFORE tsc -b (apps/node + social statically
# import @envoymesh/envoy-harness*). Matches npm run node:build / social:build.
# Staging (stage-tauri-envoy-harness-bundle.ps1) runs later for the Tauri
# resources copy -- this step only ensures node_modules links + dist/ exist
# so the TypeScript project-references build can typecheck.
$envoyHarnessDir = if ($env:ENVOY_HARNESS_DIR) { $env:ENVOY_HARNESS_DIR } else { Join-Path (Split-Path -Parent $RepoRoot) "envoy-harness" }

if (-not $SkipTypecheck) {
    # Self-contained: npm link file: peers → build sibling harness → peer check → tsc.
    # Do not ask the operator to run these by hand; this script owns the sequence.
    if (-not (Test-Path $envoyHarnessDir)) {
        Write-Fail "Sibling envoy-harness not found at $envoyHarnessDir"
        Write-Info "  Clone or copy it next to EnvoyMesh (or set `$env:ENVOY_HARNESS_DIR), then re-run this script:"
        Write-Info "    git clone <envoy-harness-url> $envoyHarnessDir"
        exit 1
    }

    # file: peers (envoy-harness*, agent-catalog) only appear after npm install.
    # Stale node_modules (pre-FH catalog) is the usual Windows failure mode.
    $peerProbePkgs = @(
        "@envoymesh\envoy-harness",
        "@envoymesh\agent-catalog",
        "@envoymesh\envoy-harness-client",
        "@envoymesh\envoy-harness-ehui"
    )
    $missingPeerLinks = @()
    foreach ($pkg in $peerProbePkgs) {
        $cand = @(
            (Join-Path $RepoRoot "node_modules\$pkg"),
            (Join-Path $RepoRoot "apps\social\node_modules\$pkg"),
            (Join-Path $RepoRoot "apps\node\node_modules\$pkg")
        )
        $found = $cand | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
        if (-not $found) { $missingPeerLinks += $pkg }
    }
    if ($missingPeerLinks.Count -gt 0) {
        Write-Info "Missing file: peer links ($($missingPeerLinks -join ', ')) — running npm install..."
        $npmInstallExit = Invoke-ExternalQuiet npm install --no-audit --no-fund
        if ($npmInstallExit -ne 0) {
            Write-Fail "npm install failed (exit $npmInstallExit) while linking envoy-harness peers"
            exit 1
        }
    } else {
        Write-Info "file: peer package links present"
    }

    # envoy-harness imports these EnvoyMesh packages, so they must exist first.
    Write-Info "Building EnvoyMesh packages used by envoy-harness..."
    $preBuildExit = Invoke-ExternalQuiet npx tsc -b packages/identity packages/agent-adapter
    if ($preBuildExit -ne 0) {
        Write-Fail "could not build packages/identity and packages/agent-adapter (exit $preBuildExit)"
        exit 1
    }

    # build:envoy-harness always builds ..\envoy-harness.
    $ehInstallExit = Invoke-ExternalQuiet node scripts/lib/harness-install.mjs ensure ../envoy-harness
    if ($ehInstallExit -ne 0) {
        Write-Fail "could not install envoy-harness dependencies (exit $ehInstallExit)"
        exit 1
    }

    Write-Info "Building peer envoy-harness (required for tsc)..."
    $ehBuildExit = Invoke-ExternalQuiet npm run build:envoy-harness
    if ($ehBuildExit -ne 0) {
        Write-Fail "npm run build:envoy-harness failed (exit $ehBuildExit)"
        Write-Info "  Needs pnpm in PATH and a healthy sibling at $envoyHarnessDir"
        exit 1
    }

    $peerCheckExit = Invoke-ExternalQuiet npm run peer:deps:check
    if ($peerCheckExit -ne 0) {
        # Links can still lag after package.json churn; refresh once then recheck.
        Write-Info "peer:deps:check failed — refreshing npm links once and retrying..."
        $npmInstallExit = Invoke-ExternalQuiet npm install --no-audit --no-fund
        if ($npmInstallExit -ne 0) {
            Write-Fail "npm install failed (exit $npmInstallExit) while repairing peer links"
            exit 1
        }
        $peerCheckExit = Invoke-ExternalQuiet npm run peer:deps:check
    }
    if ($peerCheckExit -ne 0) {
        Write-Fail "peer:deps:check still failing after npm install + build:envoy-harness"
        Write-Info "  Sibling: $envoyHarnessDir"
        Write-Info "  See build-logs above for (no link) vs (no built entry)"
        exit 1
    }
    Write-Ok "envoy-harness peers built and linked"

    Write-Info "TypeScript build (tsc -b)..."
    # Full workspace project-references build (same as build-desktop.sh).
    # `npm run node:build` alone can leave packages/api/dist stale when only
    # apps/node timestamps change -- that ships the old join-invite merge.
    $tcExit = Invoke-ExternalQuiet npx tsc -b
    if ($tcExit -ne 0) {
        Write-Fail "npx tsc -b failed (exit $tcExit). The Tauri bundle requires compiled workspace packages + apps\node\dist\."
        exit 1
    }
    if (-not (Test-Path $nodeDistEntry)) {
        Write-Fail "npx tsc -b returned 0 but apps\node\dist\src\index.js is still missing -- check the build output for errors."
        exit 1
    }
    Write-Ok "EnvoyMesh workspace + node compiled"
} else {
    Write-Info "-SkipTypecheck: skipping npx tsc -b"
    if (-not (Test-Path $nodeDistEntry)) {
        Write-Fail "apps\node\dist\src\index.js missing and -SkipTypecheck was passed -- cannot continue"
        exit 1
    }
    $apiMergeJs = Join-Path $RepoRoot "packages\api\dist\wan-join-invite.js"
    if (-not (Test-Path $apiMergeJs) -or -not (Select-String -Path $apiMergeJs -Pattern "isBootstrapRelayMultiaddr" -Quiet)) {
        Write-Fail "packages\api\dist\wan-join-invite.js lacks isBootstrapRelayMultiaddr -- rebuild with npx tsc -b before -SkipTypecheck"
        exit 1
    }
}

# 1a. Node.js sidecar (the binary the Tauri shell spawns to run the EnvoyMesh node).
Write-Info "Staging Node.js sidecar..."
$nodeRuntimeDest = Join-Path $TauriResources "node-runtime"
$nodeExe = Join-Path $nodeRuntimeDest "node.exe"
$nodeDownloadUrl = $null
$nodeVersionScript = Join-Path $PSScriptRoot "resolve-node-sidecar-version.mjs"
$nodeArch = (node -p "process.arch")
if ($nodeArch -ne "x64" -and $nodeArch -ne "arm64") {
    Write-Fail "Unsupported architecture: $nodeArch"
    exit 1
}
$reuseSidecar = (-not $ForceNodeSidecar) -and (Test-Path $nodeExe)
if ($reuseSidecar) {
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    $stagedVersion = ""
    $stagedArch = ""
    $stagedOk = $false
    try {
        $stagedVersion = "$(& $nodeExe --version 2>$null)".Trim()
        $stagedArch = "$(& $nodeExe -p process.arch 2>$null)".Trim()
        & node $nodeVersionScript --check "$stagedVersion" 2>$null
        $stagedOk = ($LASTEXITCODE -eq 0) -and ($stagedArch -eq $nodeArch)
    } catch {
        $stagedOk = $false
    } finally {
        $ErrorActionPreference = $prevEap
    }
    if (-not $stagedOk) {
        Write-Warn "Staged sidecar ($stagedVersion $stagedArch) is unusable -- downloading a new one."
        $reuseSidecar = $false
    }
}
if (-not $reuseSidecar) {
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    $nodeVersion = "$(& node $nodeVersionScript --prefer-host)".Trim()
    $nodeVersionExit = $LASTEXITCODE
    $ErrorActionPreference = $prevEap
    if ($nodeVersionExit -ne 0 -or -not $nodeVersion) {
        Write-Fail "Could not resolve a Node.js sidecar version"
        exit 1
    }
    $nodeArchive = "node-v${nodeVersion}-win-${nodeArch}.zip"
    $nodeDownloadUrl = "https://nodejs.org/dist/v${nodeVersion}/${nodeArchive}"
    $nodeTmp = Join-Path ([System.IO.Path]::GetTempPath()) ("node-sidecar-" + [System.Guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Force -Path $nodeTmp | Out-Null
    try {
        $zipPath = Join-Path $nodeTmp $nodeArchive
        Write-Info "Downloading $nodeDownloadUrl"
        try {
            Invoke-WebRequest -UseBasicParsing -Uri $nodeDownloadUrl -OutFile $zipPath -ErrorAction Stop
        } catch {
            Write-Fail "Failed to fetch $nodeDownloadUrl -- check internet connectivity. Re-run without -ForceNodeSidecar to reuse a previously downloaded sidecar."
            throw
        }
        Expand-Archive -Path $zipPath -DestinationPath $nodeTmp -Force
        if (Test-Path $nodeRuntimeDest) {
            Remove-Item -Recurse -Force $nodeRuntimeDest
        }
        New-Item -ItemType Directory -Force -Path $nodeRuntimeDest | Out-Null
        $srcNode = Join-Path $nodeTmp ("node-v${nodeVersion}-win-${nodeArch}\node.exe")
        if (Test-Path $srcNode) {
            Copy-Item -Force $srcNode $nodeExe
            Write-Ok "Node.js $nodeVersion ($nodeArch) staged at $nodeExe"
        } else {
            Write-Fail "node.exe not found in expanded archive -- bundle structure may have changed"
            exit 1
        }
    } finally {
        Remove-Item -Recurse -Force $nodeTmp -ErrorAction SilentlyContinue
    }
} else {
    $existingVersion = (& $nodeExe --version 2>$null) -replace '^v', ''
    Write-Info "Reusing staged sidecar: $nodeExe ($existingVersion). Use -ForceNodeSidecar to redownload."
}

# 1a2. envoy-harness (Phase 8) -- BEFORE node bundle (matches build-desktop.sh).
# Builds the sibling monorepo and copies dist/ into resources\envoy-harness*\.
# stage-bundle-node-runtime.ps1 then wires the same built packages into
# resources\node\node_modules\@envoymesh\ for first-launch module resolution.
Write-Info "Staging envoy-harness (Phase 8 -- vendor from sibling monorepo)..."
$stageEnvoyHarnessBundle = Join-Path $PSScriptRoot "stage-tauri-envoy-harness-bundle.ps1"
if (-not (Test-Path $stageEnvoyHarnessBundle)) {
    Write-Fail "missing $stageEnvoyHarnessBundle"
    exit 1
}
& $stageEnvoyHarnessBundle
if ($LASTEXITCODE -ne 0) {
    Write-Fail "stage-tauri-envoy-harness-bundle.ps1 failed -- envoy-harness will not be available at runtime. Set `$env:STAGE_ENVOY_HARNESS=`"0`" to skip for debug builds."
    exit 1
}
Write-Ok "envoy-harness staged"

# 1b. EnvoyMesh node (compiled JS + production npm deps).
Write-Info "Staging EnvoyMesh node runtime..."
$stageNodePs1 = Join-Path $PSScriptRoot "stage-bundle-node-runtime.ps1"
if (-not (Test-Path $stageNodePs1)) {
    Write-Fail "$stageNodePs1 missing -- this script must live in scripts\ next to its bash twin."
    exit 1
}
# The inner script uses `Write-Error` with $ErrorActionPreference="Stop", which
# becomes a terminating exception in the outer scope. Also honour a non-zero
# exit from the import probe (`exit 1`) -- that used to be ignored, so the
# build continued to push-credentials and reported a confusing later failure.
$stageError = $null
$stageNodeExit = 0
# Probe the staged runtime with the Node binary that ships in the bundle.
$prevNodeExe = $env:ENVOYMESH_NODE_EXE
$env:ENVOYMESH_NODE_EXE = $nodeExe
try {
    & $stageNodePs1 -Dest (Join-Path $TauriResources "node")
    $stageNodeExit = $LASTEXITCODE
} catch {
    $stageError = $_.Exception.Message
    if ($null -eq $stageNodeExit -or $stageNodeExit -eq 0) { $stageNodeExit = 1 }
} finally {
    $env:ENVOYMESH_NODE_EXE = $prevNodeExe
}
if ($stageError -or ($stageNodeExit -ne 0)) {
    Write-Fail "stage-bundle-node-runtime.ps1 failed"
    if ($stageError) { Write-Info "  Reason: $stageError" }
    if ($stageNodeExit -ne 0) { Write-Info "  Exit code: $stageNodeExit (often the end-to-end import probe)" }
    Write-Info "  The most common cause is a workspace package without a built dist. From the repo root, run:"
    Write-Info "    npx tsc -b"
    exit 1
}

# 1b2. Push credentials (push-config.json + APNs .p8 + FCM service account).
# Must run AFTER node staging (which recreates resources\node\). Secrets live
# only on the packager's machine (gitignored at repo root); relative paths in
# push-config.json resolve via ENVOYMESH_NODE_BUNDLE_DIR at runtime.
# Default: fail if push-config.json exists but AuthKey / serviceAccountKey missing.
if (-not $env:REQUIRE_PUSH_CREDENTIALS) {
    $env:REQUIRE_PUSH_CREDENTIALS = "1"
}
Write-Info "Staging push credentials (REQUIRE_PUSH_CREDENTIALS=$($env:REQUIRE_PUSH_CREDENTIALS))..."
$stagePushPs1 = Join-Path $PSScriptRoot "stage-tauri-push-credentials.ps1"
if (Test-Path $stagePushPs1) {
    & $stagePushPs1 -RepoRoot $RepoRoot -Dest (Join-Path $TauriResources "node")
    if ($LASTEXITCODE -ne 0 -and $null -ne $LASTEXITCODE) {
        Write-Fail "stage-tauri-push-credentials.ps1 failed (exit $LASTEXITCODE)"
        exit 1
    }
} else {
    Write-Fail "stage-tauri-push-credentials.ps1 missing -- cannot stage APNs/FCM secrets for EnvoyGo push"
    exit 1
}

# 1c. OpenClaw gateway.
Write-Info "Staging OpenClaw gateway..."
Write-Info "OpenClaw extensions filter: -OpenClawExtensions=$OpenClawExtensions"
$openclawSrc = Join-Path $RepoRoot "packages/openclaw"
$openclawDest = Join-Path $TauriResources "openclaw"
# Self-healing: if the staged tree's node_modules exists from a previous run
# AND we still have access to the source, re-prune in the SOURCE (where pnpm's
# preinstall scripts live) and copy the pruned node_modules to staged. This
# is the safety net for the NSIS 2 GB limit: a staged tree with devDeps
# still present blows past 2 GB and makensis crashes with "Internal compiler
# error #12345: error mmapping file ... is out of range". The user should
# never need -ForceOpenClaw just to get a working bundle.
# (Earlier we tried to prune in the staged copy, but the staged copy excludes
# `scripts/` so pnpm's preinstall script crashed. Pruning has to happen where
# pnpm can actually find its postinstall scripts -- that's the source.)
if (-not $SkipOpenClawPrune -and `
    (Test-Path (Join-Path $openclawSrc "package.json")) -and `
    (Test-Path (Join-Path $openclawSrc "node_modules")) -and `
    (Test-Path (Join-Path $openclawDest "node_modules"))) {
    Write-Info "Pruning devDependencies from OpenClaw source (idempotent -- safe to skip with -SkipOpenClawPrune)..."
    # We used to call `pnpm prune --prod` here, but pnpm 11.x is unreliable
    # in this build's environment:
    #   * With a stale pnpm-lock.yaml (June) vs. current node_modules, pnpm
    #     runs `pnpm install --prod` *instead* of actually removing devDeps
    #     (verified: 19 devDeps were still on disk after a "successful"
    #     pnpm prune).
    #   * Without a TTY, pnpm aborts with ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY
    #     and refuses to proceed (CI=true was the documented escape hatch
    #     but doesn't change pnpm's install behaviour above).
    #   * With a TTY it'd prompt for Y/n, which is unreachable from this
    #     unattended build.
    # So: do the prune ourselves. Read devDependencies from package.json,
    # delete the top-level symlinks/junctions and the .pnpm virtual-store
    # entries. Same effect pnpm prune --prod would have had, no version
    # compat, no network, no prompts, runs in seconds.
    $openclawPkg = Join-Path $openclawSrc "package.json"
    if (Test-Path $openclawPkg) {
        try {
            $pkgObj = Get-Content $openclawPkg -Raw -Encoding UTF8 | ConvertFrom-Json
            $devDeps = @($pkgObj.devDependencies.PSObject.Properties.Name)
        } catch {
            $devDeps = @()
        }
    } else {
        $devDeps = @()
    }
    if ($devDeps.Count -gt 0) {
        $nmSrc = Join-Path $openclawSrc "node_modules"
        $pnpmVirtSrc = Join-Path $nmSrc ".pnpm"
        # Build-time tools that the staging pipeline invokes via `npx ...`
        # from the openclaw cwd. `pnpm prune --prod` historically kept them
        # because pnpm 11.x was actually running `pnpm install --prod`
        # (verified: my probe added 32 prod packages including esbuild) --
        # our manual prune doesn't have that side effect, so we must
        # preserve them explicitly.
        $openclawKeep = @("esbuild")
        $removed = 0
        foreach ($dep in $devDeps) {
            if ($openclawKeep -contains $dep) { continue }
            $topLevel = Join-Path $nmSrc $dep
            if (Test-Path $topLevel) {
                Remove-TreeWindowsSafe $topLevel | Out-Null
                $removed++
            }
            # pnpm 11.x flattens deps into .pnpm/<name>@<ver>/node_modules/<name>/;
            # the virtual-store directory is .pnpm/<name>@<ver>/. We delete
            # the whole <name>@* dir to drop the dep + its transitive copies.
            if (Test-Path $pnpmVirtSrc) {
                Get-ChildItem -Path $pnpmVirtSrc -Directory -Filter ("$dep@*") -ErrorAction SilentlyContinue | ForEach-Object {
                    Remove-TreeWindowsSafe $_.FullName | Out-Null
                    $removed++
                }
            }
        }
        $kept = $devDeps.Count - ($devDeps.Count - $removed)
        Write-Ok "Pruned $removed devDep dirs from source ($($devDeps.Count) declared, $kept kept as build tools)"
    } else {
        Write-Info "  No devDependencies declared -- nothing to prune"
    }
    # Re-copy the freshly-pruned node_modules to staged (long-path aware).
    $nmSrc = Join-Path $openclawSrc "node_modules"
    $nmDst = Join-Path $openclawDest "node_modules"
    if (Test-Path $nmDst) {
        if (-not (Remove-TreeWindowsSafe $nmDst)) {
            Write-Fail "Could not clear staged OpenClaw node_modules (Windows long path). Try: cmd /c rmdir /s /q `"$nmDst`""
            exit 1
        }
    }
    try {
        Copy-TreeWindowsSafe -Src $nmSrc -Dst $nmDst | Out-Null
    } catch {
        Write-Fail "Failed re-copying pruned node_modules: $($_.Exception.Message)"
        exit 1
    }
    Write-Ok "Re-copied pruned node_modules to staged tree"
}
$openclawStaged = (Test-Path (Join-Path $openclawDest "openclaw.mjs")) -and `
                  (Test-Path (Join-Path $openclawDest "package.json")) -and `
                  (Test-Path (Join-Path $openclawDest "node_modules")) -and `
                  (Test-Path (Join-Path $openclawDest "node_modules/openclaw/package.json"))
# Tightened reuse gate: also require node_modules/openclaw/package.json
# (the runtime plugin-SDK self-reference). A missing self-ref makes the
# gateway refuse to start with "OpenClaw tree is incomplete", so force
# a fresh re-stage instead of silently reusing broken cached state.
# Matches the gate in scripts/stage-tauri-openclaw-bundle.sh.
#
# Source stamp (scripts/openclaw-stage-stamp.mjs): auto re-stage when
# packages/openclaw changes -- no manual -ForceOpenClaw after upgrades.
$openclawStampScript = Join-Path $PSScriptRoot "openclaw-stage-stamp.mjs"
$openclawStampFile = Join-Path $openclawDest ".openclaw-stage-stamp"
$openclawExpectedStamp = $null
if ((Test-Path $openclawStampScript) -and (Test-Path $openclawSrc)) {
    try {
        $openclawExpectedStamp = (& node $openclawStampScript $openclawSrc 2>$null | Select-Object -First 1)
        if ($openclawExpectedStamp) { $openclawExpectedStamp = $openclawExpectedStamp.Trim() }
    } catch {
        $openclawExpectedStamp = $null
    }
}
if ($openclawStaged -and -not $ForceOpenClaw -and $openclawExpectedStamp) {
    $stagedStamp = $null
    if (Test-Path $openclawStampFile) {
        $stagedStamp = (Get-Content -Path $openclawStampFile -TotalCount 1 -ErrorAction SilentlyContinue)
        if ($stagedStamp) { $stagedStamp = $stagedStamp.Trim() }
    }
    if ($stagedStamp -ne $openclawExpectedStamp) {
        if ([string]::IsNullOrEmpty($stagedStamp)) {
            Write-Info "No .openclaw-stage-stamp on staged OpenClaw -- re-staging (first stamp)."
        } else {
            Write-Info "packages\openclaw changed -- re-staging OpenClaw."
            Write-Info "  staged:  $stagedStamp"
            Write-Info "  source:  $openclawExpectedStamp"
        }
        $openclawStaged = $false
    }
}
if ($openclawStaged -and -not $ForceOpenClaw) {
    Write-Info "Reusing staged OpenClaw at $openclawDest. Use -ForceOpenClaw to re-stage."
    if ($openclawExpectedStamp) {
        Write-Info "  stamp: $openclawExpectedStamp"
    }

    # Validate dist/entry.js -- if it's missing or a broken stub, force re-stage.
    # EnvoyMesh writes bootstrap stubs at runtime that reference src/ (excluded
    # from Tauri resources). The bash twin does the same check in
    # stage-tauri-openclaw-bundle.sh.
    $stagedEntry = Join-Path $openclawDest "dist/entry.js"
    $needRestage = $false
    if (-not (Test-Path $stagedEntry)) {
        Write-Info "  dist/entry.js is missing -- forcing re-stage"
        $needRestage = $true
    } else {
        $entryContent = Get-Content $stagedEntry -Raw -ErrorAction SilentlyContinue
        if ($entryContent -and ($entryContent -match "EnvoyMesh bootstrap" -or $entryContent -match "from.*src/cli/run-main")) {
            Write-Info "  dist/entry.js is a broken stub -- forcing re-stage"
            $needRestage = $true
        }
    }

    if (-not $needRestage) {
        # Self-heal: if a previous build's pnpm prune --prod ran in the staged
        # tree (without pnpm-workspace.yaml), it moved production deps to
        # node_modules/.ignored/. Restore them -- the compiled dist/*.js files
        # import these at runtime. Must handle scoped packages (@scope/name)
        # by merging individual sub-packages, not the scope directory.
        $ignoredDir = Join-Path $openclawDest "node_modules/.ignored"
        $nmDir = Join-Path $openclawDest "node_modules"
        if (Test-Path $ignoredDir) {
            $restored = 0
            foreach ($pkg in (Get-ChildItem -Path $ignoredDir -Directory -ErrorAction SilentlyContinue)) {
                $destPkg = Join-Path $nmDir $pkg.Name
                if (Test-Path $destPkg) {
                    # Scope dir or package exists -- merge sub-packages.
                    foreach ($sub in (Get-ChildItem -Path $pkg.FullName -Directory -ErrorAction SilentlyContinue)) {
                        $destSub = Join-Path $destPkg $sub.Name
                        if (-not (Test-Path $destSub)) {
                            Move-Item -Force $sub.FullName $destSub
                            $restored++
                        }
                    }
                } else {
                    Move-Item -Force $pkg.FullName $destPkg
                    $restored++
                }
            }
            Remove-TreeWindowsSafe $ignoredDir | Out-Null
            if ($restored -gt 0) {
                Write-Info "Restored $restored package(s) from node_modules\.ignored/ (prune artefact)"
            }
        }

        # Self-heal: workspace staging doesn't create a node_modules/openclaw/
        # self-reference. dist/*.js uses `import "openclaw/..."` for the
        # plugin SDK, and a stray pnpm prune --prod can additionally remove
        # the dir entirely. This is the missing piece the .ignored heal
        # cannot restore (openclaw is the package being installed, not a
        # dependency of it). Idempotent -- safe to run on every reuse.
        # Mirrors the heal in scripts/stage-tauri-openclaw-bundle.sh.
        Ensure-OpenClawSelfReference -OpenClawRoot $openclawDest
        if (Test-Path (Join-Path $openclawDest "node_modules\openclaw\package.json")) {
            Write-Info "Restored node_modules\openclaw\ self-reference (workspace staging fix)"
        } else {
            Write-Warn "Could not restore node_modules\openclaw\ -- staged tree is missing package.json"
        }

        # Prune unused extensions on reuse -- the cache may predate the
        # allowlist (3 GB of 143 extensions exceeds NSIS 2 GB cap).
        # Controlled by -OpenClawExtensions (see param block).
        $openclawExtAllowlist = Resolve-OpenClawExtAllowlist -Filter $OpenClawExtensions
        if ($null -ne $openclawExtAllowlist) {
            foreach ($extDir in @(
                (Join-Path $openclawDest "dist\extensions"),
                (Join-Path $openclawDest "dist-runtime\extensions"),
                (Join-Path $openclawDest "extensions")
            )) {
                if (Test-Path $extDir) {
                    $removedCount = 0
                    Get-ChildItem -Path $extDir -Directory | Where-Object {
                        -not ($openclawExtAllowlist -contains $_.Name)
                    } | ForEach-Object {
                        Remove-TreeWindowsSafe $_.FullName | Out-Null
                        $removedCount++
                    }
                    if ($removedCount -gt 0) {
                        $rel = $extDir.Substring($openclawDest.Length + 1)
                        Write-Info "Pruned $removedCount unused extensions from $rel on reuse"
                    }
                }
            }
        } else {
            Write-Info "Keeping all OpenClaw extensions (-OpenClawExtensions all)"
        }

        # Self-heal: cached OpenClaw trees often predate the compiled
        # envoymesh channel (or lost it during a prune/pack). Without
        # extensions/envoymesh/index.js the home node refuses to start
        # OpenClaw with "OpenClaw tree is incomplete".
        $envExtJs = Join-Path $openclawDest "extensions\envoymesh\index.js"
        if (-not (Test-Path $envExtJs)) {
            Write-Info "extensions\envoymesh\index.js missing from staged OpenClaw -- healing..."
            $extSrcRoot = Join-Path $RepoRoot "OpenClawExtension"
            $healed = Install-EnvoyMeshOpenClawExtension -OpenClawRoot $openclawDest -ExtensionSrc $extSrcRoot
            if (-not $healed -or -not (Test-Path $envExtJs)) {
                Write-Info "  Could not heal envoymesh extension -- forcing full OpenClaw re-stage"
                $needRestage = $true
            }
        }

        # NOTE: We do NOT run pnpm prune --prod in the staged tree here.
        # The staged tree lacks pnpm-workspace.yaml and packages/, so
        # pnpm would orphan most production deps (json5, chalk, express,
        # ws, etc.) -> ERR_MODULE_NOT_FOUND at runtime. The first prune in
        # the source tree already removed devDeps correctly.
    }
    if ($needRestage) {
        # dist/entry.js broken and/or envoymesh missing -- fall through to
        # the full re-stage logic below by clearing the staged flag.
        $openclawStaged = $false
    }
}
if (-not $openclawStaged -or $ForceOpenClaw) {
    if (-not (Test-Path (Join-Path $openclawSrc "package.json")) -and `
        -not (Test-Path (Join-Path $openclawSrc "openclaw.mjs"))) {
        Write-Info "packages\openclaw missing -- install-openclaw.ps1 will clone from GitHub..."
    }

    # Delegate the wrapper install / entry.js bootstrap to install-openclaw.ps1
    # when it's present (matches the bash twin's behavior).
    $installOpenclawPs1 = Join-Path $PSScriptRoot "install-openclaw.ps1"
    if (Test-Path $installOpenclawPs1) {
        & $installOpenclawPs1
        if ($LASTEXITCODE -ne 0) {
            Write-Warn "install-openclaw.ps1 returned non-zero (continuing)"
        }
    } else {
        Write-Warn "install-openclaw.ps1 not found -- assuming OpenClaw is already bootstrapped"
    }

    if (-not (Test-Path (Join-Path $openclawSrc "package.json"))) {
        Write-Fail "packages\openclaw still missing after bootstrap -- drop a clone in or run scripts\setup.ps1"
        exit 1
    }

    # Copy EnvoyMesh channel extension into OpenClaw source if it's at the
    # repo root (the path setup.ps1 uses).
    if (Test-Path (Join-Path $RepoRoot "OpenClawExtension")) {
        $extSrc = Join-Path $RepoRoot "OpenClawExtension"
        $extDst = Join-Path $openclawSrc "extensions/envoymesh"
        if (Test-Path (Join-Path $openclawSrc "extensions")) {
            if (Test-Path $extDst) { Remove-Item -Recurse -Force $extDst }
            New-Item -ItemType Directory -Force -Path (Join-Path $openclawSrc "extensions") | Out-Null
            Copy-Item -Recurse -Force $extSrc $extDst
            if (Test-Path (Join-Path $extDst "node_modules")) {
                Remove-Item -Recurse -Force (Join-Path $extDst "node_modules")
            }
            Write-Ok "Copied envoymesh channel extension to packages\openclaw\extensions\envoymesh"

            # Compile the extension's .ts sources to .js so the gateway can
            # load them at runtime.  The openclaw build uses git ls-files to
            # discover extensions -- our copied extension is not git-tracked,
            # so it won't be compiled by pnpm run build.  We use esbuild
            # (already in openclaw's node_modules) for fast transpilation.
            Write-Info "Compiling EnvoyMesh extension (.ts -> .js)..."
            $compileError = $null
            Push-Location $extDst
            try {
                & npx esbuild (Get-ChildItem -Path "." -Filter "*.ts").FullName `
                    --bundle=false --format=esm --platform=node `
                    --outdir=. --out-extension:.js=.js --allow-overwrite
                if ($LASTEXITCODE -ne 0) { $compileError = "esbuild top-level failed (exit $LASTEXITCODE)" }
                Get-ChildItem -Path "src" -Filter "*.ts" | ForEach-Object {
                    if ($_.Name -match '\.test\.ts$') { return }
                    & npx esbuild $_.FullName `
                        --bundle=false --format=esm --platform=node `
                        --outdir=src --out-extension:.js=.js --allow-overwrite
                    if ($LASTEXITCODE -ne 0 -and -not $compileError) { $compileError = "esbuild src/$($_.Name) failed (exit $LASTEXITCODE)" }
                }
            } finally { Pop-Location }
            if ($compileError) {
                Write-Warn "Extension compilation issue: $compileError (extension may be incomplete)"
            }
            if (-not (Test-Path (Join-Path $extDst "index.js"))) {
                Write-Fail "EnvoyMesh extension index.js not produced -- aborting build"
                exit 1
            }
            Write-Ok "EnvoyMesh extension compiled"
        } else {
            Write-Warn "packages\openclaw\extensions does not exist -- skipping extension copy"
        }
    }

    # Build OpenClaw (pnpm install + build). pnpm is required by the build
    # process; pnpm 10 switches to the version each project pins.
    if (-not (Get-Command "pnpm" -ErrorAction SilentlyContinue)) {
        Write-Info "Installing pnpm@10..."
        npm install -g pnpm@10
        if ($LASTEXITCODE -ne 0) {
            Write-Fail "Could not install pnpm"
            exit 1
        }
    }

    Push-Location $openclawSrc
    try {
        # IMPORTANT: do NOT set $env:CI = "true" here. pnpm's CI mode:
        #   1. Defaults to --frozen-lockfile (overriding our --no-frozen-lockfile)
        #   2. Fails on postinstall script errors
        #   3. Fails on peer-dep warnings
        #   4. Refuses to install if the lockfile is even slightly out of date
        # Result on Windows: pnpm errors with "Lockfile is not up to date with
        # package.json changes" or "EACCES" on a postinstall script. The
        # bash twin gets away with CI=true because (a) it pipes pnpm through
        # `tail -8` (silently swallowing the exit code) and (b) macOS pnpm
        # has different postinstall defaults. We do not want to be that
        # fragile. Run pnpm in its normal mode and capture the real exit code.

        # Pre-flight: if the user's pnpm is still pointing at the default
        # registry.npmjs.org and we're on a Windows box, check whether the
        # default registry is reachable. In China and many corporate
        # networks, registry.npmjs.org is slow or blocked; the China
        # mirror (https://registry.npmmirror.com) is dramatically faster.
        # We only auto-switch on the first failure so users in
        # well-connected regions (US, EU, etc.) keep the default.
        $pnpmRegistry = (& pnpm config get registry 2>$null) -as [string]
        if ([string]::IsNullOrWhiteSpace($pnpmRegistry)) { $pnpmRegistry = "https://registry.npmjs.org/" }
        if ($pnpmRegistry -match "registry\.npmjs\.org") {
            $probeResult = $null
            try {
                $probeResult = Invoke-WebRequest -UseBasicParsing -Uri $pnpmRegistry -Method Head -TimeoutSec 5 -ErrorAction Stop
            } catch {
                $probeResult = $null
            }
            if (-not $probeResult) {
                Write-Warn "Default registry $pnpmRegistry unreachable -- likely a slow/blocked network"
                Write-Info "Auto-switching to China mirror for this run: https://registry.npmmirror.com/"
                $env:npm_config_registry = "https://registry.npmmirror.com/"
                pnpm config set registry "https://registry.npmmirror.com/" | Out-Null
            }
        }

        # Fail fast on Node / package-manager gates before the multi-GB
        # download. OpenClaw's preinstall script is the source of truth
        # (currently requires Node >=24.16.0 <25 || >=26.1.0 on newer
        # checkouts; older checkouts only warn about non-pnpm).
        $preinstallGate = Join-Path $openclawSrc "scripts\preinstall-package-manager-warning.mjs"
        if (Test-Path $preinstallGate) {
            $hostNode = (node -p "process.versions.node" 2>$null)
            Write-Info "OpenClaw preinstall gate (host Node $hostNode)..."
            & node $preinstallGate
            if ($LASTEXITCODE -ne 0) {
                Write-Fail "OpenClaw preinstall check failed under Node $hostNode"
                Write-Info "  Upgrade Node to satisfy packages\openclaw (see the error above),"
                Write-Info "  then re-run: .\scripts\build-desktop.ps1 -ForceNodeSidecar"
                Write-Info "  (-ForceNodeSidecar redownloads the Node sidecar to match the new host)."
                Pop-Location
                exit 1
            }
        }

        # Run pnpm via the synchronous call operator (`&`). This is the
        # pattern that worked for the user when they ran pnpm install
        # directly. It streams live output to the console, captures
        # $LASTEXITCODE in the parent scope, and avoids the Windows-only
        # pitfalls of Start-Process:
        #   - `Start-Process pnpm` fails with "%1 is not a valid Win32
        #     application" because pnpm is a .cmd shim, not a .exe
        #   - `Start-Process -RedirectStandardOutput` + a reader job
        #     holding the same file causes a sharing violation that makes
        #     pnpm exit in 0s with code 1
        # `& pnpm install` works because PowerShell resolves pnpm
        # through PATHEXT (pnpm.cmd / pnpm.ps1) and inherits the parent's
        # stdout/stderr naturally.
        #
        # Do NOT pipe through Tee-Object / Out-Host: on Windows that
        # buffers native-command output so the console stays blank for
        # tens of minutes while pnpm is still working (OpenClaw is a
        # multi-GB cold install). Log with Start-Transcript instead;
        # use --reporter=append-only so progress is line-based (no TTY
        # spinner that dies when stdout is redirected).
        #
        # Trade-off: no automatic timeout. Ctrl-C if it truly hangs.
        # Warm cache: a few minutes. Cold Windows + Defender: often
        # 15-45+ min. An hour with zero CPU is a hang; an hour with
        # node.exe active is still installing.
        $pnpmLog = Join-Path $openclawSrc "pnpm.out"
        if (Test-Path $pnpmLog) { Remove-Item -Force $pnpmLog -ErrorAction SilentlyContinue }
        Write-Info "pnpm install (OpenClaw is large -- cold Windows installs often take 15-45+ min)..."
        Write-Info "  live progress below; also logging to packages\openclaw\pnpm.out"
        Write-Info "  if the console is quiet, check Task Manager for node.exe / pnpm CPU"
        $sw = [System.Diagnostics.Stopwatch]::StartNew()
        try {
            Start-Transcript -Path $pnpmLog -Force | Out-Null
        } catch {
            # Transcript may fail under some hosts; install still proceeds.
        }
        try {
            & pnpm.cmd install --no-frozen-lockfile --reporter=append-only
            $pnpmExit = $LASTEXITCODE
        } finally {
            try { Stop-Transcript | Out-Null } catch { }
        }
        $sw.Stop()
        Write-Info "pnpm install finished in $([int]$sw.Elapsed.TotalSeconds)s (exit $pnpmExit)"

        if ($pnpmExit -ne 0) {
            Write-Info "Retrying with clean node_modules..."
            if (Test-Path "node_modules") {
                if (-not (Remove-TreeWindowsSafe "node_modules")) {
                    Write-Fail "Could not delete packages\openclaw\node_modules (Windows long-path). Close other apps locking it, then: cmd /c rmdir /s /q packages\openclaw\node_modules"
                    Pop-Location
                    exit 1
                }
            }
            $sw = [System.Diagnostics.Stopwatch]::StartNew()
            try {
                Start-Transcript -Path $pnpmLog -Force | Out-Null
            } catch { }
            try {
                & pnpm.cmd install --no-frozen-lockfile --reporter=append-only
                $pnpmExit = $LASTEXITCODE
            } finally {
                try { Stop-Transcript | Out-Null } catch { }
            }
            $sw.Stop()
            if ($pnpmExit -ne 0) {
                Write-Fail "pnpm install failed after retry (exit $pnpmExit)"
                Write-Info "  Common fixes:"
                Write-Info "    - Upgrade Node if preinstall complained (need >=24.16 <25 or >=26.1)"
                Write-Info "    - Set the China mirror: pnpm config set registry https://registry.npmmirror.com"
                Write-Info "    - Check connectivity: Test-NetConnection registry.npmjs.org -Port 443"
                Write-Info "    - Exclude packages\openclaw from Windows Defender realtime scan"
                Write-Info "    - Or run pnpm install manually: cd packages\openclaw ; pnpm install --no-frozen-lockfile"
                Pop-Location
                exit 1
            }
        }

        # CRITICAL: do NOT prune --prod before the build. pnpm run build
        # uses devDependencies (tsdown, tsx, etc.) to compile the
        # production code. Pruning first would delete those and the build
        # would fail with "Cannot find module 'tsdown'". Prune AFTER the
        # build, so devDeps are only removed from the staged tree.

        Write-Info "pnpm run build (this can take 1-2 minutes)..."
        # Newer OpenClaw (openclaw-native-declarations) walks module resolution
        # upward and ABORTS when EnvoyMesh's root node_modules is an ancestor
        # ("Declaration input escapes checkout"). Building inside
        # packages\openclaw cannot work on a normal EnvoyMesh checkout --
        # build in a sibling dir and copy dist back instead.
        $ancestorNm = Join-Path $RepoRoot "node_modules"
        $skipOpenClawBuild = $false
        if (Test-Path -LiteralPath $ancestorNm) {
            if (Test-OpenClawDistUsable $openclawSrc) {
                Write-Warn "EnvoyMesh root node_modules present -- skipping OpenClaw rebuild; reusing existing dist\"
                $skipOpenClawBuild = $true
                $buildExit = 0
            } else {
                Write-Warn "EnvoyMesh root node_modules present -- OpenClaw cannot build in packages\openclaw"
                Write-Info "  Auto-building in sibling checkout (one-time clone + install + build)..."
                # Must leave packages\openclaw cwd before sibling work uses Push-Location.
                Pop-Location
                $sibOk = Invoke-OpenClawSiblingBuild -DestOpenClawSrc $openclawSrc
                Push-Location $openclawSrc
                if (-not $sibOk) {
                    Write-Fail "Sibling OpenClaw build failed"
                    Write-OpenClawNestedBuildHelp
                    Pop-Location
                    exit 1
                }
                $skipOpenClawBuild = $true
                $buildExit = 0
            }
        }
        if (-not $skipOpenClawBuild) {
            $sw = [System.Diagnostics.Stopwatch]::StartNew()
            & pnpm run build
            $buildExit = $LASTEXITCODE
            $sw.Stop()
            Write-Info "pnpm run build finished in $([int]$sw.Elapsed.TotalSeconds)s (exit $buildExit)"
        } else {
            Write-Info "pnpm run build skipped (dist ready)"
        }

        if ($buildExit -ne 0) {
            if (Test-OpenClawDistUsable $openclawSrc) {
                Write-Warn "OpenClaw build returned non-zero (exit $buildExit) -- keeping existing usable dist\"
            } else {
                Write-Fail "OpenClaw build failed (exit $buildExit) and packages\openclaw\dist is not usable"
                Write-OpenClawNestedBuildHelp
                Pop-Location
                exit 1
            }
        }
        if (-not (Test-Path "dist/entry.js")) {
            Write-Fail "OpenClaw build did not produce dist\entry.js -- gateway will not start"
            Pop-Location
            exit 1
        }
        if (-not (Test-Path "dist/config/config.js")) {
            Write-Fail "OpenClaw dist\config\config.js missing -- gateway will not start (stub/incomplete dist)"
            Write-OpenClawNestedBuildHelp
            Pop-Location
            exit 1
        }

        # Drop dev deps AFTER the build so the staged tree is smaller.
        # (Belt and suspenders: the rsync exclude list below also drops
        # dev cruft at copy time, but pnpm prune --prod keeps
        # node_modules compact, which matters because the bundle ships
        # to end users via the Tauri installer.)
        Write-Info "pnpm prune --prod (clean staged tree)..."
        & pnpm prune --prod
        $pruneExit = $LASTEXITCODE
        if ($pruneExit -ne 0) {
            Write-Warn "pnpm prune --prod failed (continuing -- staged tree will be larger)"
        }
    } finally {
        Pop-Location
    }

    # Copy ONLY what the gateway needs at runtime (whitelist). A blacklist
    # against Get-ChildItem -Force keeps tripping on Windows-only junk
    # (`.openclaw` junctions, odd `CHANGELOG` reparse points, IDE dirs) and
    # robocopy exit 16. Runtime needs: package.json, openclaw.mjs, dist/,
    # extensions/, skills/, dist-runtime/, plus node_modules/ below.
    if (Test-Path $openclawDest) {
        if (-not (Remove-TreeWindowsSafe $openclawDest)) {
            Write-Fail "Could not clear previous staged OpenClaw at $openclawDest"
            exit 1
        }
    }
    New-Item -ItemType Directory -Force -Path $openclawDest | Out-Null

    $openclawKeepFiles = @(
        "package.json",
        "openclaw.mjs",
        "LICENSE",
        "THIRD_PARTY_NOTICES.md"
    )
    $openclawKeepDirs = @(
        "dist",
        "dist-runtime",
        "extensions",
        "skills"
    )

    Write-Info "Copying OpenClaw runtime whitelist (dist/extensions/skills + entry files)..."
    foreach ($name in $openclawKeepFiles) {
        $srcItem = Join-Path $openclawSrc $name
        if (-not (Test-Path -LiteralPath $srcItem)) { continue }
        Copy-Item -Force -LiteralPath $srcItem -Destination (Join-Path $openclawDest $name)
    }
    foreach ($name in $openclawKeepDirs) {
        $srcItem = Join-Path $openclawSrc $name
        if (-not (Test-Path -LiteralPath $srcItem)) { continue }
        if (-not ((Get-Item -LiteralPath $srcItem).PSIsContainer)) {
            Write-Info "Skipping non-directory $name"
            continue
        }
        # Skip if the top-level entry itself is a junction/symlink.
        $item = Get-Item -LiteralPath $srcItem -Force
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
            Write-Warn "Skipping reparse point directory: $name"
            continue
        }
        try {
            Copy-TreeWindowsSafe -Src $srcItem -Dst (Join-Path $openclawDest $name) | Out-Null
            Write-Info "  staged $name\"
        } catch {
            Write-Fail "Failed copying ${name}: $($_.Exception.Message)"
            exit 1
        }
    }
    if (Test-Path (Join-Path $openclawSrc "node_modules")) {
        try {
            Write-Info "  staging node_modules\ (long -- may take several minutes)..."
            Copy-TreeWindowsSafe `
                -Src (Join-Path $openclawSrc "node_modules") `
                -Dst (Join-Path $openclawDest "node_modules") | Out-Null
        } catch {
            Write-Fail "Failed copying OpenClaw node_modules: $($_.Exception.Message)"
            exit 1
        }
    }

    # Install clawhub CLI into the staged tree so the "Installed" skills tab
    # works in the Windows installer.  clawhub is a separate npm package
    # (not part of openclaw's deps) -- without it, `clawhub list` fails.
    #
    # Do NOT run `npm install` inside the staged OpenClaw tree: that tree was
    # built with pnpm and its package.json uses protocols npm rejects
    # (EUNSUPPORTEDPROTOCOL). Install clawhub in an empty temp package, then
    # copy the package + .bin shims in. Failure is non-fatal.
    $clawhubBinCmd = Join-Path $openclawDest "node_modules\.bin\clawhub.cmd"
    $clawhubBinUnix = Join-Path $openclawDest "node_modules\.bin\clawhub"
    $clawhubPkg = Join-Path $openclawDest "node_modules\clawhub\package.json"
    if (-not (Test-Path $clawhubPkg)) {
        Write-Info "Installing clawhub CLI into staged node_modules..."
        $clawTmp = Join-Path $env:TEMP ("envoymesh-clawhub-" + [guid]::NewGuid().ToString("N"))
        $prevEap = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        try {
            New-Item -ItemType Directory -Force -Path $clawTmp | Out-Null
            Push-Location $clawTmp
            try {
                & npm.cmd init -y 2>&1 | Out-Null
                & npm.cmd install clawhub --no-fund --no-audit 2>&1 |
                    Select-Object -Last 5 |
                    ForEach-Object { Write-Host "  $_" }
            } finally { Pop-Location }

            $srcPkg = Join-Path $clawTmp "node_modules\clawhub"
            $dstNm = Join-Path $openclawDest "node_modules"
            $dstPkg = Join-Path $dstNm "clawhub"
            $dstBin = Join-Path $dstNm ".bin"
            if (Test-Path $srcPkg) {
                if (Test-Path $dstPkg) { Remove-TreeWindowsSafe $dstPkg | Out-Null }
                New-Item -ItemType Directory -Force -Path $dstNm | Out-Null
                Copy-TreeWindowsSafe -Src $srcPkg -Dst $dstPkg -ExcludeFiles @() | Out-Null
                New-Item -ItemType Directory -Force -Path $dstBin | Out-Null
                foreach ($shimName in @("clawhub", "clawhub.cmd", "clawhub.ps1")) {
                    $srcShim = Join-Path $clawTmp "node_modules\.bin\$shimName"
                    if (Test-Path $srcShim) {
                        Copy-Item -Force $srcShim (Join-Path $dstBin $shimName)
                    }
                }
            }
        } catch {
            Write-Warn "clawhub install threw: $($_.Exception.Message)"
        } finally {
            $ErrorActionPreference = $prevEap
            if (Test-Path $clawTmp) { Remove-TreeWindowsSafe $clawTmp | Out-Null }
        }
        if ((Test-Path $clawhubPkg) -and ((Test-Path $clawhubBinCmd) -or (Test-Path $clawhubBinUnix))) {
            Write-Ok "clawhub CLI installed"
        } else {
            Write-Warn "clawhub install failed -- 'Installed' skills tab will be unavailable"
        }
    }

    # Self-heal: if the source tree had pnpm prune --prod run without
    # pnpm-workspace.yaml (e.g. stray build), packages may be in .ignored/.
    # Restore them so the staged tree has everything dist/*.js imports.
    # Must handle scoped packages by merging individual sub-packages.
    $ignoredDir = Join-Path $openclawDest "node_modules/.ignored"
    $nmDir = Join-Path $openclawDest "node_modules"
    if (Test-Path $ignoredDir) {
        $restored = 0
        foreach ($pkg in (Get-ChildItem -Path $ignoredDir -Directory -ErrorAction SilentlyContinue)) {
            $destPkg = Join-Path $nmDir $pkg.Name
            if (Test-Path $destPkg) {
                foreach ($sub in (Get-ChildItem -Path $pkg.FullName -Directory -ErrorAction SilentlyContinue)) {
                    $destSub = Join-Path $destPkg $sub.Name
                    if (-not (Test-Path $destSub)) {
                        Move-Item -Force $sub.FullName $destSub
                        $restored++
                    }
                }
            } else {
                Move-Item -Force $pkg.FullName $destPkg
                $restored++
            }
        }
        Remove-TreeWindowsSafe $ignoredDir | Out-Null
        if ($restored -gt 0) {
            Write-Info "Restored $restored package(s) from node_modules\.ignored/"
        }
    }

    # Install the compiled envoymesh extension into the OpenClaw plugin discovery
    # directories.  OpenClaw's resolveBundledDirFromPackageRoot() scans:
    #   1. dist/extensions/          (source checkout with built tree)
    #   2. dist-runtime/extensions/  (runtime tree -- preferred in DMG bundles)
    #   3. extensions/              (source tree fallback)
    # In the DMG (not a source checkout), if BOTH dist/extensions/ AND
    # dist-runtime/extensions/ exist, it picks dist-runtime/extensions/.
    # Install into ALL of them so whichever root is chosen, envoymesh is found.
    #
    # Also fix package.json entry points: the source declares
    #   "openclaw.extensions": ["./index.ts"]
    # but in the DMG only .js files exist (no tsx/jiti). Rewrite to .js.
    $envExtSrc = Join-Path $openclawDest "extensions\envoymesh"
    $bundledExtDirs = @(
        (Join-Path $openclawDest "dist\extensions"),
        (Join-Path $openclawDest "dist-runtime\extensions"),
        (Join-Path $openclawDest "extensions")
    )
    if (-not (Test-Path (Join-Path $envExtSrc "index.js"))) {
        # Source copy/compile may have been skipped (missing OpenClawExtension
        # or packages/openclaw/extensions). Heal into the staged tree directly.
        Write-Info "Staged extensions\envoymesh\index.js missing -- installing from OpenClawExtension..."
        $ok = Install-EnvoyMeshOpenClawExtension `
            -OpenClawRoot $openclawDest `
            -ExtensionSrc (Join-Path $RepoRoot "OpenClawExtension")
        if (-not $ok -or -not (Test-Path (Join-Path $envExtSrc "index.js"))) {
            Write-Fail "extensions\envoymesh\index.js missing after OpenClaw stage -- OpenClaw will not start. Ensure OpenClawExtension/ exists at repo root."
            exit 1
        }
    }
    if (Test-Path $envExtSrc) {
        foreach ($distExtDir in $bundledExtDirs) {
            if (-not (Test-Path $distExtDir)) { continue }
            $envExtDst = Join-Path $distExtDir "envoymesh"
            if (Test-Path $envExtDst) { continue }  # already installed
            Write-Info "Installing envoymesh into $(Split-Path (Split-Path $distExtDir -Parent) -Leaf)\$(Split-Path $distExtDir -Leaf)\..."
            Copy-Item -Recurse -Force $envExtSrc $envExtDst
            # Remove leftover .ts source files -- only .js is needed at runtime
            Get-ChildItem -Path $envExtDst -Filter "*.ts" -Recurse | Remove-Item -Force
            # Fix package.json: replace .ts references with .js (UTF-8 without BOM)
            $pkgJson = Join-Path $envExtDst "package.json"
            if (Test-Path $pkgJson) {
                $content = Get-Content -Path $pkgJson -Raw -Encoding UTF8
                $content = $content -replace '"\.\/index\.ts"', '"./index.js"'
                $content = $content -replace '"\.\/setup-entry\.ts"', '"./setup-entry.js"'
                $utf8NoBom = New-Object System.Text.UTF8Encoding $false
                [System.IO.File]::WriteAllText($pkgJson, $content.TrimEnd() + "`n", $utf8NoBom)
            }
            # Verify critical files
            if (-not (Test-Path (Join-Path $envExtDst "index.js")) -or
                -not (Test-Path (Join-Path $envExtDst "openclaw.plugin.json"))) {
                Write-Fail "envoymesh plugin incomplete in $distExtDir -- aborting"
                exit 1
            }
        }
        $jsCount = (Get-ChildItem -Path $envExtSrc -Filter "*.js" -Recurse).Count
        Write-Ok "envoymesh installed in all plugin discovery roots ($jsCount .js files each)"
    }

    # Prune unused OpenClaw extensions -- the full set is ~143 dirs with
    # production node_modules deps totalling ~2.2 GB. Default keep list is the
    # EnvoyMesh agent allowlist (envoymesh + search/agent utils; no Diff UI or
    # third-party chat channels -- Social is the chat surface). Keeping all
    # extensions pushes the NSIS installer past its 2 GB hard cap.
    # Prune ALL extension directories: dist/extensions/, dist-runtime/extensions/,
    # and extensions/. Controlled by -OpenClawExtensions (see param block).
    $openclawExtAllowlist = Resolve-OpenClawExtAllowlist -Filter $OpenClawExtensions
    if ($null -ne $openclawExtAllowlist) {
        Write-Info ("Pruning to allowlist ({0} extensions)" -f $openclawExtAllowlist.Count)
        foreach ($extBase in $bundledExtDirs) {
            if (Test-Path $extBase) {
                $removedCount = 0
                Get-ChildItem -Path $extBase -Directory | Where-Object {
                    -not ($openclawExtAllowlist -contains $_.Name)
                } | ForEach-Object {
                    if (-not (Remove-TreeWindowsSafe $_.FullName)) {
                        Write-Warn "Could not fully prune extension $($_.Name) (long path) -- continuing"
                    }
                    $removedCount++
                }
                if ($removedCount -gt 0) {
                    Write-Info "Pruned $removedCount unused extensions from $(Split-Path (Split-Path $extBase -Parent) -Leaf)\$(Split-Path $extBase -Leaf)\"
                }
            }
        }
    } else {
        Write-Info "Keeping all OpenClaw extensions (-OpenClawExtensions all)"
    }

    # NOTE: We do NOT run `pnpm prune --prod` here in the staged tree.
    # The staged tree is missing pnpm-workspace.yaml and packages/, so pnpm
    # sees it as a plain single package. The root package.json has hundreds
    # of dependencies that pnpm resolves via workspace sub-packages -- without
    # those sub-packages, pnpm concludes most deps (json5, chalk, express,
    # ws, etc.) are orphaned and moves them to node_modules/.ignored/. But the
    # compiled dist/*.js files still import them at runtime ->
    # ERR_MODULE_NOT_FOUND crash. The first prune (in the source tree, above)
    # already removed devDeps while the workspace structure was intact, so the
    # copied node_modules is correct.

    # Clean up dangling symlinks in node_modules/.bin/ left behind by prune.
    # Tauri scans every file under resources/ and fails on missing targets.
    # The bash twin does the same in stage-tauri-openclaw-bundle.sh.
    $openclawBinDir = Join-Path $openclawDest "node_modules/.bin"
    if (Test-Path $openclawBinDir) {
        $cleaned = 0
        Get-ChildItem -Path $openclawBinDir -Force | Where-Object {
            # On Windows, junction points and symlinks both report IsTrue in
            # Attributes. Check if the target exists.
            $_.Attributes -band [System.IO.FileAttributes]::ReparsePoint
        } | ForEach-Object {
            $target = $_.FullName
            # Use Resolve-Path with ErrorAction SilentlyContinue -- if it
            # resolves, the target exists. If not, it's dangling.
            try {
                $null = $_.ResolveLinkTarget($false)
                # Re-check the actual file exists (ResolveLinkTarget succeeds
                # on some dangling links on Windows). Test-Path is authoritative.
                if (-not (Test-Path $target)) {
                    Remove-Item -Force $target -ErrorAction SilentlyContinue
                    $cleaned++
                }
            } catch {
                # ResolveLinkTarget failed -- link is dangling
                Remove-Item -Force $target -ErrorAction SilentlyContinue
                $cleaned++
            }
        }
        if ($cleaned -gt 0) {
            Write-Info "Removed $cleaned dangling symlinks from node_modules\.bin/"
        }
    }

    # Self-heal: workspace staging doesn't create node_modules/openclaw/
    # self-reference. dist/*.js uses `import "openclaw/..."` for the plugin
    # SDK, and a stray pnpm prune --prod can additionally remove the dir
    # entirely. Idempotent -- also runs in the reuse path above.
    # Mirrors the heal in scripts/stage-tauri-openclaw-bundle.sh.
    Ensure-OpenClawSelfReference -OpenClawRoot $openclawDest
    if (Test-Path (Join-Path $openclawDest "node_modules\openclaw\package.json")) {
        Write-Info "Restored node_modules\openclaw\ as self-reference (workspace staging fix)"
    } else {
        Write-Warn "Could not restore node_modules\openclaw\ -- staged tree is missing package.json"
    }

    Write-Ok "OpenClaw staged at $openclawDest"
}

# 1c-bis. Scrub dev-only tooling + orphaned natives from staged OpenClaw
# node_modules. OpenClaw marks typescript/vite/esbuild/etc. as PRODUCTION
# deps, so `pnpm prune --prod` cannot remove them. Extension pruning also
# leaves heavy native scopes (@github, @openai, …) hoisted in node_modules.
# On Windows those orphans alone are ~1.85 GB -- the usual reason one PC
# stages ~2.8 GB while another lands ~1.4 GB installers.
#
# CRITICAL: scrub top-level AND node_modules/.pnpm/<pkg>@* (pnpm virtual
# store). robocopy /XJD skips junction'd top-level links, so a top-level-only
# scrub silently no-ops while .pnpm still holds the full binaries.
# KEEP highlight.js (sessions-*.js). KEEP @anthropic-ai/sdk (dist/anthropic-*.js).

function Get-DirSizeBytes([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) { return 0L }
    try {
        $sum = (Get-ChildItem -LiteralPath $Path -Recurse -File -Force -ErrorAction SilentlyContinue |
            Measure-Object -Property Length -Sum -ErrorAction SilentlyContinue).Sum
        if ($null -eq $sum) { return 0L }
        return [long]$sum
    } catch { return 0L }
}

# Remove a package from a node_modules root: top-level entry + matching .pnpm
# virtual-store dirs. Returns bytes removed (best-effort).
function Remove-OpenClawNmPackage {
    param(
        [Parameter(Mandatory = $true)][string]$NmRoot,
        [Parameter(Mandatory = $true)][string]$Pkg
    )
    $removedBytes = 0L
    $targets = New-Object System.Collections.Generic.List[string]

    $top = Join-Path $NmRoot $Pkg
    if (Test-Path -LiteralPath $top) { [void]$targets.Add($top) }

    $pnpm = Join-Path $NmRoot ".pnpm"
    if (Test-Path -LiteralPath $pnpm) {
        # pnpm store names: lodash@1.2.3_…  or  @scope+name@1.2.3_…
        if ($Pkg -match '^@([^/]+)/(.+)$') {
            $filter = "@$($Matches[1])+$($Matches[2])@*"
            Get-ChildItem -LiteralPath $pnpm -Directory -Filter $filter -ErrorAction SilentlyContinue |
                ForEach-Object { [void]$targets.Add($_.FullName) }
        } elseif ($Pkg.StartsWith("@")) {
            # Whole scope (@github, @openai, …)
            Get-ChildItem -LiteralPath $pnpm -Directory -Filter ($Pkg + "+*") -ErrorAction SilentlyContinue |
                ForEach-Object { [void]$targets.Add($_.FullName) }
        } else {
            Get-ChildItem -LiteralPath $pnpm -Directory -Filter ($Pkg + "@*") -ErrorAction SilentlyContinue |
                ForEach-Object { [void]$targets.Add($_.FullName) }
        }
    }

    foreach ($t in $targets) {
        if (-not (Test-Path -LiteralPath $t)) { continue }
        $sz = Get-DirSizeBytes $t
        if (-not (Remove-TreeWindowsSafe $t)) {
            Write-Warn "Could not delete scrub target (long path?): $t"
            continue
        }
        $removedBytes += $sz
    }
    return $removedBytes
}

$script:OpenClawDevOnlyPackages = @(
    # Keep in sync with scripts/stage-tauri-openclaw-bundle.sh _openclaw_dev_only_packages
    "typescript", "@typescript",
    "@oxlint", "@oxlint-tsgolint",
    "@shikijs",
    "vite", "@rolldown", "rolldown", "rolldown-plugin-dts",
    "esbuild", "@esbuild",
    "vitest", "@vitest",
    "playwright-core", "playwright",
    "jsdom",
    "tree-sitter-bash", "tree-sitter",
    "@babel",
    "webpack", "rollup",
    "lightningcss",
    "lightningcss-darwin-arm64", "lightningcss-win32-x64-msvc",
    "lightningcss-linux-x64-gnu", "lightningcss-linux-arm64-gnu",
    "oxfmt", "@oxfmt",
    "tsdown"
)
# Also match lightningcss-* platform packages discovered at scrub time.
$script:OpenClawOrphanedNativesWithDeps = @(
    # Format: @{ Pkg = "..."; Deps = @("ext1", "ext2") }
    # Scrub Pkg only when none of Deps exist under extensions/roots.
    @{ Pkg = "@node-llama-cpp";   Deps = @() },
    @{ Pkg = "node-llama-cpp";    Deps = @() },
    @{ Pkg = "@github";           Deps = @("copilot", "github-copilot", "copilot-proxy") },
    @{ Pkg = "@openai";           Deps = @("codex", "codex-supervisor") },
    @{ Pkg = "@zed-industries";   Deps = @("acpx") },
    @{ Pkg = "@lancedb";          Deps = @("memory-lancedb") },
    @{ Pkg = "@matrix-org";       Deps = @("matrix") },
    @{ Pkg = "@tloncorp";         Deps = @("tlon", "matrix") },
    @{ Pkg = "@azure";            Deps = @("msteams", "azure-speech", "microsoft", "microsoft-foundry") },
    @{ Pkg = "@microsoft";        Deps = @("msteams", "microsoft", "microsoft-foundry") },
    @{ Pkg = "@opentelemetry";    Deps = @("diagnostics-otel", "diagnostics-prometheus") },
    @{ Pkg = "@pierre";           Deps = @("diffs") },
    @{ Pkg = "@discordjs";        Deps = @("discord") },
    @{ Pkg = "@larksuiteoapi";    Deps = @("feishu") },
    @{ Pkg = "@line";             Deps = @("line") },
    @{ Pkg = "@slack";            Deps = @("slack") },
    # Deep @aws-sdk/.pnpm paths routinely hit Windows MAX_PATH (260) and
    # makensis fails with "failed opening file". Only needed by Bedrock/Tlon.
    @{ Pkg = "@aws-sdk";          Deps = @("amazon-bedrock", "amazon-bedrock-mantle", "tlon") },
    @{ Pkg = "@smithy";           Deps = @("amazon-bedrock", "amazon-bedrock-mantle", "tlon") },
    # Ultra-long operation filenames under @mistralai/.../models/operations/
    # routinely exceed Windows MAX_PATH once nested in .pnpm (same class of
    # failure as Pi's mistral prune). Not on the default extension allowlist.
    @{ Pkg = "@mistralai";        Deps = @("mistral") }
)

function Test-ExtensionKept {
    param([string[]]$Exts, [string]$TreeRoot)
    foreach ($ext in $Exts) {
        foreach ($sub in @("extensions", "dist\extensions", "dist-runtime\extensions")) {
            if (Test-Path (Join-Path $TreeRoot "$sub\$ext")) { return $true }
        }
    }
    return $false
}

$scrubbedNmDir = Join-Path $openclawDest "node_modules"
$scrubbedCount = 0
$scrubbedBytes = 0L
if (Test-Path -LiteralPath $scrubbedNmDir) {
    Write-Info "Scrubbing OpenClaw node_modules (top-level + .pnpm)..."
    foreach ($pkg in $script:OpenClawDevOnlyPackages) {
        $n = Remove-OpenClawNmPackage -NmRoot $scrubbedNmDir -Pkg $pkg
        if ($n -gt 0) { $scrubbedCount++; $scrubbedBytes += $n }
    }
    # Platform-specific lightningcss binaries not in the static list.
    Get-ChildItem -LiteralPath $scrubbedNmDir -Directory -Filter "lightningcss-*" -ErrorAction SilentlyContinue |
        ForEach-Object {
            $n = Remove-OpenClawNmPackage -NmRoot $scrubbedNmDir -Pkg $_.Name
            if ($n -gt 0) { $scrubbedCount++; $scrubbedBytes += $n }
        }
    $pnpmLightning = Join-Path $scrubbedNmDir ".pnpm"
    if (Test-Path -LiteralPath $pnpmLightning) {
        Get-ChildItem -LiteralPath $pnpmLightning -Directory -Filter "lightningcss@*" -ErrorAction SilentlyContinue |
            ForEach-Object {
                $sz = Get-DirSizeBytes $_.FullName
                if (Remove-TreeWindowsSafe $_.FullName) {
                    $scrubbedCount++; $scrubbedBytes += $sz
                }
            }
        Get-ChildItem -LiteralPath $pnpmLightning -Directory -Filter "lightningcss-*@*" -ErrorAction SilentlyContinue |
            ForEach-Object {
                $sz = Get-DirSizeBytes $_.FullName
                if (Remove-TreeWindowsSafe $_.FullName) {
                    $scrubbedCount++; $scrubbedBytes += $sz
                }
            }
    }

    foreach ($entry in $script:OpenClawOrphanedNativesWithDeps) {
        $keep = $false
        if ($entry.Deps.Count -gt 0) {
            $keep = Test-ExtensionKept -Exts $entry.Deps -TreeRoot $openclawDest
        }
        if ($keep) {
            Write-Info "Kept $($entry.Pkg) -- dependent extension present"
            continue
        }
        $n = Remove-OpenClawNmPackage -NmRoot $scrubbedNmDir -Pkg $entry.Pkg
        if ($n -gt 0) {
            $scrubbedCount++
            $scrubbedBytes += $n
            Write-Info ("  scrubbed {0} (~{1} MB)" -f $entry.Pkg, [math]::Round($n / 1MB, 1))
        }
    }

    # Clean dangling .bin entries left by scrubbed packages.
    $binDir = Join-Path $scrubbedNmDir ".bin"
    if (Test-Path $binDir) {
        Get-ChildItem -Path $binDir -Force -ErrorAction SilentlyContinue | Where-Object {
            $_.LinkType -ne $null -and ($_.Target.Count -eq 0 -or -not (Test-Path $_.Target[0]))
        } | ForEach-Object {
            Remove-Item -Force $_.FullName -ErrorAction SilentlyContinue
        }
    }
}

if ($scrubbedCount -gt 0) {
    $scrubbedMB = [math]::Round($scrubbedBytes / 1MB, 1)
    Write-Ok "Scrubbed $scrubbedCount OpenClaw package target(s) (~$scrubbedMB MB)"
} else {
    Write-Info "OpenClaw scrub: no matching package dirs found (already clean, or layout unexpected)"
}

# Heal fat deep-copy self-refs left by older builds (replace with junctions).
Ensure-OpenClawSelfReference -OpenClawRoot $openclawDest

# Post-scrub audit: if known orphans are still on disk, the Windows long-path
# delete failed or packages only live under an unexpected path. Fail loud so
# the next PC does not silently ship a 2.8 GB staged tree.
$orphanStillPresent = @()
foreach ($entry in $script:OpenClawOrphanedNativesWithDeps) {
    if ($entry.Deps.Count -gt 0 -and (Test-ExtensionKept -Exts $entry.Deps -TreeRoot $openclawDest)) {
        continue
    }
    $top = Join-Path $scrubbedNmDir $entry.Pkg
    $sz = Get-DirSizeBytes $top
    if ($sz -gt 5MB) {
        $orphanStillPresent += ("{0} ({1} MB top-level)" -f $entry.Pkg, [math]::Round($sz / 1MB, 1))
        continue
    }
    $pnpm = Join-Path $scrubbedNmDir ".pnpm"
    if (Test-Path -LiteralPath $pnpm) {
        $filter = if ($entry.Pkg.StartsWith("@") -and ($entry.Pkg -notmatch '/')) {
            $entry.Pkg + "+*"
        } elseif ($entry.Pkg -match '^@([^/]+)/(.+)$') {
            "@$($Matches[1])+$($Matches[2])@*"
        } else {
            $entry.Pkg + "@*"
        }
        $hit = Get-ChildItem -LiteralPath $pnpm -Directory -Filter $filter -ErrorAction SilentlyContinue |
            Select-Object -First 1
        if ($hit) {
            $psz = Get-DirSizeBytes $hit.FullName
            if ($psz -gt 5MB) {
                $orphanStillPresent += ("{0} ({1} MB under .pnpm)" -f $entry.Pkg, [math]::Round($psz / 1MB, 1))
            }
        }
    }
}
if ($orphanStillPresent.Count -gt 0) {
    Write-Fail "OpenClaw scrub left heavy orphans behind (NSIS will blow past 2 GB):"
    foreach ($o in $orphanStillPresent) { Write-Info "  still present: $o" }
    Write-Info "  Re-run with -ForceOpenClaw after syncing this script, or delete apps\tauri\src-tauri\resources\openclaw and retry."
    exit 1
}

# Largest remaining top-level packages (investigation aid when totals are high).
if (Test-Path -LiteralPath $scrubbedNmDir) {
    $topLeft = Get-ChildItem -LiteralPath $scrubbedNmDir -Force -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -ne ".bin" } |
        ForEach-Object {
            [pscustomobject]@{ Name = $_.Name; MB = [math]::Round((Get-DirSizeBytes $_.FullName) / 1MB, 1) }
        } |
        Sort-Object MB -Descending |
        Select-Object -First 12
    if ($topLeft) {
        Write-Info "Largest remaining OpenClaw node_modules entries:"
        foreach ($row in $topLeft) {
            if ($row.MB -lt 1) { continue }
            Write-Host ("    {0,-28} {1,8} MB" -f $row.Name, $row.MB)
        }
    }
}

# Scrub stray build artefacts that leak in via the reuse path (the exclude
# list above only filters the fresh copy; a cached tree from before these
# entries were added still carries them).
$ArtefactsToScrub = @(
    (Join-Path $openclawDest "CHANGELOG.md"),
    (Join-Path $openclawDest "npm-shrinkwrap.json"),
    (Join-Path $openclawDest "pnpm-lock.yaml"),
    (Join-Path $openclawDest "CONTRIBUTING.md"),
    (Join-Path $openclawDest "SECURITY.md"),
    (Join-Path $openclawDest "README.md"),
    (Join-Path $openclawDest "appcast.xml"),
    (Join-Path $openclawDest ".artifacts")
)
foreach ($art in $ArtefactsToScrub) {
    if (Test-Path $art) { Remove-Item -Recurse -Force $art -ErrorAction SilentlyContinue }
}
# Drop TypeScript incremental build caches and source maps (dev-only).
$tsbuildCount = (Get-ChildItem -Path $openclawDest -Recurse -Filter "*.tsbuildinfo" -File -ErrorAction SilentlyContinue).Count
if ($tsbuildCount -gt 0) {
    Get-ChildItem -Path $openclawDest -Recurse -Filter "*.tsbuildinfo" -File |
        ForEach-Object { Remove-Item -Force $_.FullName -ErrorAction SilentlyContinue }
}
# Source maps in control-ui -- large, dev-only.
$controlUiDir = Join-Path $openclawDest "dist/control-ui/assets"
if (Test-Path $controlUiDir) {
    $mapCount = (Get-ChildItem -Path $controlUiDir -Filter "*.map" -ErrorAction SilentlyContinue).Count
    if ($mapCount -gt 0) {
        Get-ChildItem -Path $controlUiDir -Filter "*.map" |
            ForEach-Object { Remove-Item -Force $_.FullName -ErrorAction SilentlyContinue }
    }
}

# OpenClaw long-path prune (Windows / NSIS). Same failure mode as Pi:
# makensis "failed opening file" on paths >= ~260 chars under
# node_modules/.pnpm/@aws-sdk+.../dist-es/submodules/... . Drop type-only
# and map files via \\?\ enumeration; then refuse to continue if any path
# still exceeds MAX_PATH (NSIS cannot pack it).
if (Test-Path -LiteralPath $openclawDest) {
    Write-Info "Pruning non-runtime / over-long paths from OpenClaw bundle..."
    function ConvertTo-OcLongPath([string]$Path) {
        if ([string]::IsNullOrEmpty($Path)) { return $Path }
        if ($Path.StartsWith("\\?\")) { return $Path }
        if ($Path.StartsWith("\\")) { return "\\?\UNC\" + $Path.Substring(2) }
        return "\\?\" + $Path
    }
    function ConvertFrom-OcLongPath([string]$Path) {
        if ($Path.StartsWith("\\?\UNC\")) { return "\\" + $Path.Substring(8) }
        if ($Path.StartsWith("\\?\")) { return $Path.Substring(4) }
        return $Path
    }
    function Remove-OcLongPathFile([string]$Path) {
        $long = ConvertTo-OcLongPath $Path
        try {
            if ([System.IO.File]::Exists($long)) {
                $size = [long](New-Object System.IO.FileInfo $long).Length
                [System.IO.File]::Delete($long)
                return $size
            }
        } catch { }
        return 0L
    }

    $ocFiles = New-Object System.Collections.Generic.List[string]
    try {
        $enumRoot = ConvertTo-OcLongPath $openclawDest
        foreach ($f in [System.IO.Directory]::EnumerateFiles($enumRoot, "*", [System.IO.SearchOption]::AllDirectories)) {
            [void]$ocFiles.Add((ConvertFrom-OcLongPath $f))
        }
    } catch {
        Write-Warn "OpenClaw long-path enumerate failed ($($_.Exception.Message)); falling back to Get-ChildItem"
        Get-ChildItem -LiteralPath $openclawDest -Recurse -File -Force -ErrorAction SilentlyContinue |
            ForEach-Object { [void]$ocFiles.Add($_.FullName) }
    }

    $ocPruned = 0
    $ocPruneBytes = 0L
    foreach ($path in $ocFiles) {
        $name = [System.IO.Path]::GetFileName($path)
        $drop = $false
        if ($name -like "*.map") { $drop = $true }
        elseif ($name -like "*.d.ts" -or $name -like "*.d.mts" -or $name -like "*.d.cts") { $drop = $true }
        elseif ($name -like "*.tsbuildinfo") { $drop = $true }
        # Drop TypeScript sources under node_modules only (runtime uses .js).
        elseif (($name -like "*.ts") -and ($path -match '[\\/]node_modules[\\/]')) { $drop = $true }
        elseif ($name -match '\.(test|spec)\.(js|mjs|cjs)$') { $drop = $true }
        # AWS/Smithy ship parallel dist-types trees that are never required at runtime
        # and are the usual MAX_PATH offenders when nested under .pnpm.
        elseif ($path -match '[\\/]dist-types[\\/]') { $drop = $true }
        if ($drop) {
            $sz = Remove-OcLongPathFile $path
            if ($sz -gt 0 -or -not [System.IO.File]::Exists((ConvertTo-OcLongPath $path))) {
                $ocPruned++
                $ocPruneBytes += $sz
            }
        }
    }
    # Remove emptied dist-types directories (best-effort).
    try {
        $enumRoot = ConvertTo-OcLongPath $openclawDest
        $distTypeDirs = New-Object System.Collections.Generic.List[string]
        foreach ($d in [System.IO.Directory]::EnumerateDirectories($enumRoot, "dist-types", [System.IO.SearchOption]::AllDirectories)) {
            [void]$distTypeDirs.Add((ConvertFrom-OcLongPath $d))
        }
        foreach ($d in ($distTypeDirs | Sort-Object { $_.Length } -Descending)) {
            Remove-TreeWindowsSafe $d | Out-Null
        }
    } catch { }

    if ($ocPruned -gt 0) {
        Write-Ok ("Pruned {0} non-runtime OpenClaw files (~{1} MB)" -f $ocPruned, [math]::Round($ocPruneBytes / 1MB, 1))
    }

    # Re-enumerate. Any remaining path >= 260 cannot be packed by NSIS --
    # delete it (preferred packages like @mistralai should already be scrubbed
    # above; this is the safety net for the next long-name SDK).
    $tooLong = New-Object System.Collections.Generic.List[string]
    try {
        $enumRoot = ConvertTo-OcLongPath $openclawDest
        foreach ($f in [System.IO.Directory]::EnumerateFiles($enumRoot, "*", [System.IO.SearchOption]::AllDirectories)) {
            $normal = ConvertFrom-OcLongPath $f
            if ($normal.Length -ge 260) { [void]$tooLong.Add($normal) }
        }
    } catch { }
    if ($tooLong.Count -gt 0) {
        $droppedLong = 0
        $droppedLongBytes = 0L
        foreach ($p in $tooLong) {
            $sz = Remove-OcLongPathFile $p
            if ($sz -gt 0 -or -not [System.IO.File]::Exists((ConvertTo-OcLongPath $p))) {
                $droppedLong++
                $droppedLongBytes += $sz
            }
        }
        Write-Warn ("Dropped {0} over-long path(s) (>=260 chars, ~{1} MB) that NSIS cannot pack. Example:`n    {2}" -f $droppedLong, [math]::Round($droppedLongBytes / 1MB, 1), $tooLong[0])
        # Confirm none remain.
        $stillLong = New-Object System.Collections.Generic.List[string]
        try {
            $enumRoot = ConvertTo-OcLongPath $openclawDest
            foreach ($f in [System.IO.Directory]::EnumerateFiles($enumRoot, "*", [System.IO.SearchOption]::AllDirectories)) {
                $normal = ConvertFrom-OcLongPath $f
                if ($normal.Length -ge 260) { [void]$stillLong.Add($normal) }
            }
        } catch { }
        if ($stillLong.Count -gt 0) {
            Write-Fail ("OpenClaw bundle still has {0} path(s) >= 260 chars after delete. Example:`n  {1}" -f $stillLong.Count, $stillLong[0])
            exit 1
        }
    }
}

# 1c-ter. EnvoyMesh OpenClaw channel -- ALWAYS (independent of OpenClaw cache).
# Reusing a stale openclaw tree used to ship without extensions/envoymesh/index.js
# and the home node refused to start OpenClaw. This step compiles a seed and
# installs it into the staged tree every build.
Write-Info "Staging EnvoyMesh OpenClaw extension (always -- not tied to OpenClaw reuse)..."
$stageEnvoyExt = Join-Path $PSScriptRoot "stage-openclaw-envoymesh-extension.ps1"
if (-not (Test-Path $stageEnvoyExt)) {
    Write-Fail "missing $stageEnvoyExt"
    exit 1
}
& $stageEnvoyExt
if ($LASTEXITCODE -ne 0) {
    Write-Fail "stage-openclaw-envoymesh-extension.ps1 failed -- OpenClaw will not start without extensions\envoymesh\index.js"
    exit 1
}
Write-Ok "EnvoyMesh OpenClaw extension staged"

# Persist source fingerprint AFTER stage/heal so it matches post-build
# dist/entry.js (a pre-stage stamp would thrash re-stage every run).
if ((Test-Path $openclawStampScript) -and (Test-Path (Join-Path $openclawDest "openclaw.mjs"))) {
    try {
        $stampNow = (& node $openclawStampScript $openclawSrc 2>$null | Select-Object -First 1)
        if ($stampNow) {
            $stampNow = $stampNow.Trim()
            Set-Content -Path $openclawStampFile -Value $stampNow -Encoding ascii
            Write-Info "Wrote OpenClaw source stamp -> .openclaw-stage-stamp"
        }
    } catch {
        Write-Warn "Could not write .openclaw-stage-stamp: $($_.Exception.Message)"
    }
}

# 1d. Pi agent (optional). Phase EA — default OFF. Maintainer opt-in via
#     -IncludePi or STAGE_PI_BUNDLE=1. Release confs no longer list resources/pi.
$stagePi = $IncludePi -or ($env:STAGE_PI_BUNDLE -eq "1")
if ($SkipPi) { $stagePi = $false }
if ($stagePi) {
    Write-Info "Staging Pi agent (local coding sidecar)..."
    $piDest = Join-Path $TauriResources "pi"
    $piCli = Join-Path $piDest "node_modules\@earendil-works\pi-coding-agent\dist\cli.js"
    $piStaged = (Test-Path $piCli) -and (Test-Path (Join-Path $piDest ".pi-version"))
    if ($piStaged -and -not $ForcePi) {
        $piVer = (Get-Content (Join-Path $piDest ".pi-version") -Raw).Trim()
        Write-Info "Reusing staged Pi $piVer at $($piDest.Replace($RepoRoot + '\', '')). Use -ForcePi to re-stage."
    } else {
        # Delegate to fetch-pi-sidecar.ps1 -- npm-installs Pi + transitive deps.
        # Idempotent. The prune pass below trims the staged tree to runtime
        # essentials (source maps, .ts sources, test files, cross-platform
        # native prebuilds). Mirrors the bash twin scripts/stage-tauri-pi-bundle.sh.
        $fetchPs1 = Join-Path $PSScriptRoot "fetch-pi-sidecar.ps1"
        if (-not (Test-Path $fetchPs1)) {
            Write-Fail "fetch-pi-sidecar.ps1 not found at $fetchPs1"
            exit 1
        }
        # ENVOYMESH_PI_VERSION: single source of truth for the Pi pin.
        # Both fetch-pi-sidecar.{sh,ps1} and stage-tauri-pi-bundle.sh honour
        # it. Empty string -> the script's own default (0.82.1) is used.
        if ($env:ENVOYMESH_PI_VERSION) {
            Write-Info "Using ENVOYMESH_PI_VERSION=$env:ENVOYMESH_PI_VERSION"
            & $fetchPs1 -Version $env:ENVOYMESH_PI_VERSION -Force:$ForcePi
        } else {
            & $fetchPs1 -Force:$ForcePi
        }
        if ($LASTEXITCODE -ne 0) {
            Write-Fail "Pi sidecar staging failed -- aborting build. Use -SkipPi to omit Pi from this bundle."
            exit 1
        }
    }

    # Bundle fd + ripgrep so GUI/Tauri launches (stripped PATH) do not hang
    # on Pi's GitHub auto-download. Safe on reuse -- script is idempotent.
    $fetchPiTools = Join-Path $PSScriptRoot "fetch-pi-tools.ps1"
    if (-not (Test-Path $fetchPiTools)) {
        Write-Fail "fetch-pi-tools.ps1 not found at $fetchPiTools"
        exit 1
    }
    Write-Info "Staging Pi tools (fd + ripgrep)..."
    & $fetchPiTools
    if ($LASTEXITCODE -ne 0) {
        Write-Fail "fetch-pi-tools.ps1 failed -- Pi may hang in the GUI without fd/rg"
        exit 1
    }
    if (-not (Test-Path (Join-Path $piDest "bin\fd.exe"))) {
        Write-Fail "Pi tools missing after fetch (expected $piDest\bin\fd.exe)"
        exit 1
    }
    Write-Ok "Pi tools (fd.exe + rg.exe)"

    # Prune pass -- mirrors scripts/stage-tauri-pi-bundle.sh (the bash twin
    # delegates to this from build-desktop.sh). Skipped when -SkipPiPrune
    # is set; safe to leave on for every reuse (idempotent).
    #
    # CRITICAL (Windows / NSIS): Get-ChildItem cannot see paths >= ~260 chars
    # (MAX_PATH). Pi's nested @mistralai ...operations/<very-long-name>.d.ts.map
    # paths exceed that, so a naive "*.map" prune leaves them in place and
    # makensis fails with "failed opening file". Use \\?\ + .NET enumeration
    # for delete, and strip *.d.ts (runtime only needs .js).
    if (-not $SkipPiPrune) {
        Write-Info "Pruning non-runtime files from Pi bundle (long-path aware)..."
        $pruned = 0
        $pruneBytes = 0L

        function ConvertTo-Win32LongPath([string]$Path) {
            if ([string]::IsNullOrEmpty($Path)) { return $Path }
            if ($Path.StartsWith("\\?\")) { return $Path }
            if ($Path.StartsWith("\\")) { return "\\?\UNC\" + $Path.Substring(2) }
            return "\\?\" + $Path
        }
        function ConvertFrom-Win32LongPath([string]$Path) {
            if ($Path.StartsWith("\\?\UNC\")) { return "\\" + $Path.Substring(8) }
            if ($Path.StartsWith("\\?\")) { return $Path.Substring(4) }
            return $Path
        }
        function Remove-PiLongPathFile([string]$Path) {
            $long = ConvertTo-Win32LongPath $Path
            try {
                if ([System.IO.File]::Exists($long)) {
                    $size = [long](New-Object System.IO.FileInfo $long).Length
                    [System.IO.File]::Delete($long)
                    return $size
                }
            } catch { }
            return 0L
        }
        function Remove-PiLongPathDirectory([string]$Path) {
            $long = ConvertTo-Win32LongPath $Path
            try {
                if ([System.IO.Directory]::Exists($long)) {
                    [System.IO.Directory]::Delete($long, $true)
                    return $true
                }
            } catch { }
            Remove-Item -LiteralPath $Path -Recurse -Force -ErrorAction SilentlyContinue
            return -not (Test-Path -LiteralPath $Path)
        }

        # Enumerate with \\?\ so paths > MAX_PATH are visible.
        $piFiles = New-Object System.Collections.Generic.List[string]
        try {
            $enumRoot = ConvertTo-Win32LongPath $piDest
            foreach ($f in [System.IO.Directory]::EnumerateFiles($enumRoot, "*", [System.IO.SearchOption]::AllDirectories)) {
                [void]$piFiles.Add((ConvertFrom-Win32LongPath $f))
            }
        } catch {
            Write-Warn "Long-path enumerate failed ($($_.Exception.Message)); falling back to Get-ChildItem (may miss deep paths)"
            Get-ChildItem -LiteralPath $piDest -Recurse -File -Force -ErrorAction SilentlyContinue |
                ForEach-Object { [void]$piFiles.Add($_.FullName) }
        }

        foreach ($path in $piFiles) {
            $name = [System.IO.Path]::GetFileName($path)
            $drop = $false
            # Source maps (incl. *.d.ts.map) -- never needed at runtime; also the
            # files that most often exceed Windows MAX_PATH under @mistralai.
            if ($name -like "*.map") { $drop = $true }
            # Declarations -- runtime only needs compiled .js.
            elseif ($name -like "*.d.ts" -or $name -like "*.d.mts" -or $name -like "*.d.cts") { $drop = $true }
            # TypeScript sources (not declarations -- already handled above).
            elseif ($name -like "*.ts") { $drop = $true }
            elseif ($name -match '\.(test|spec)\.(js|mjs|cjs)$') { $drop = $true }

            if (-not $drop) { continue }
            $sz = Remove-PiLongPathFile $path
            if ($sz -gt 0) {
                $pruned++
                $pruneBytes += $sz
            }
        }

        # Test / CI scaffolding dirs (best-effort; short paths usually).
        foreach ($dirName in @("__tests__", "__mocks__", "test", "tests", ".github", ".husky", ".vscode", ".pi")) {
            Get-ChildItem -Path $piDest -Recurse -Directory -Filter $dirName -ErrorAction SilentlyContinue |
                Where-Object { $_.FullName -notmatch '[\\/]\.bin[\\/]' } |
                ForEach-Object {
                    $sz = 0L
                    try {
                        $long = ConvertTo-Win32LongPath $_.FullName
                        foreach ($f in [System.IO.Directory]::EnumerateFiles($long, "*", [System.IO.SearchOption]::AllDirectories)) {
                            try { $sz += [long](New-Object System.IO.FileInfo $f).Length } catch { }
                        }
                    } catch { }
                    if (Remove-PiLongPathDirectory $_.FullName) {
                        $pruneBytes += $sz
                    }
                }
        }

        # Cross-platform native prebuilds -- Pi's native deps ship prebuilt
        # bindings for every OS/arch combo. Drop everything except the
        # host's. The Windows binary itself (x86_64-pc-windows-msvc) is
        # the only combo we ship on Windows.
        $hostOs = "win32"
        $hostArch = switch ($env:PROCESSOR_ARCHITECTURE) {
            "AMD64" { "x64" }
            "ARM64" { "arm64" }
            default { "x64" }
        }
        $prebuildDirs = @(Get-ChildItem -Path $piDest -Recurse -Directory -Filter "prebuilds" -ErrorAction SilentlyContinue)
        $nativePruned = 0
        foreach ($pbDir in $prebuildDirs) {
            $parent = $pbDir.Parent.FullName
            foreach ($sibling in @(Get-ChildItem -Path $parent -Directory -ErrorAction SilentlyContinue)) {
                $name = $sibling.Name
                if ($name -eq "${hostOs}-${hostArch}" -or
                    $name -eq $hostOs -or
                    $name -eq $hostArch -or
                    $name -eq "node-v127" -or
                    $name -eq "release" -or
                    $name -eq "debug") {
                    continue
                }
                if ($name -match '^(darwin|linux|win32|freebsd|openbsd)-' -or
                    $name -match '^armv7l$|^ia32$|^universal$' -or
                    $name -match '-(x64|arm64|armv7l|ia32|universal)$') {
                    if (Remove-PiLongPathDirectory $sibling.FullName) {
                        $nativePruned++
                    }
                }
            }
        }

        # Fail fast if anything still exceeds MAX_PATH -- NSIS cannot pack it.
        $tooLong = New-Object System.Collections.Generic.List[string]
        try {
            $enumRoot = ConvertTo-Win32LongPath $piDest
            foreach ($f in [System.IO.Directory]::EnumerateFiles($enumRoot, "*", [System.IO.SearchOption]::AllDirectories)) {
                $normal = ConvertFrom-Win32LongPath $f
                if ($normal.Length -ge 260) { [void]$tooLong.Add($normal) }
            }
        } catch { }
        if ($tooLong.Count -gt 0) {
            Write-Fail ("Pi bundle still has {0} path(s) >= 260 chars (NSIS will fail). Example:`n  {1}`nRe-run with -ForcePi after pulling this prune fix, or use -SkipPi." -f $tooLong.Count, $tooLong[0])
            exit 1
        }

        if ($pruned -gt 0 -or $nativePruned -gt 0) {
            $pruneMb = [math]::Round($pruneBytes / 1MB, 1)
            Write-Ok "Pruned $pruned non-runtime files + $nativePruned cross-platform native prebuild dirs (~${pruneMb} MB)"
        } else {
            Write-Info "No prune targets found (already clean)"
        }
    } else {
        Write-Info "-SkipPiPrune: skipping Pi prune pass (-SkipPiPrune)"
    }

    # Post-stage smoke -- mirrors scripts/smoke-pi-bundle.sh (bash twin runs
    # this inside stage-tauri-pi-bundle.sh). Catches "tree looks fine but
    # CLI crashes on import" before the NSIS link step.
    if ($env:SMOKE_PI -ne "0") {
        Write-Info "Running Pi post-stage smoke (set SMOKE_PI=0 to skip)..."
        $smokeNode = $null
        if (Test-Path $nodeExe) {
            $smokeNode = $nodeExe
        } elseif (Get-Command "node" -ErrorAction SilentlyContinue) {
            $smokeNode = (Get-Command "node").Source
        }
        if (-not $smokeNode) {
            Write-Fail "No Node binary available for Pi smoke"
            exit 1
        }
        $smokeLog = Join-Path ([System.IO.Path]::GetTempPath()) ("envoymesh-pi-smoke-" + [guid]::NewGuid().ToString("N") + ".log")
        $smokeOk = $false
        try {
            Push-Location $piDest
            try {
                $combined = & $smokeNode $piCli --help 2>&1 | Out-String
                $smokeExit = $LASTEXITCODE
            } finally {
                Pop-Location
            }
            Set-Content -LiteralPath $smokeLog -Value $combined -ErrorAction SilentlyContinue
            $bannerOk = $combined -match '(?i)pi[- ]coding[- ]agent|Usage:|\bpi\b'
            if ($smokeExit -ne 0) {
                Write-Host $combined
                Write-Fail "Pi smoke failed -- CLI exited $smokeExit. Log: $smokeLog"
                exit 1
            }
            if (-not $bannerOk) {
                Write-Host $combined
                Write-Fail "Pi smoke failed -- no recognisable --help banner. Log: $smokeLog"
                exit 1
            }
            $smokeOk = $true
            Write-Ok "Pi CLI smoke passed (exit 0, banner recognised)"
        } catch {
            Write-Fail "Pi smoke failed: $($_.Exception.Message)"
            exit 1
        } finally {
            if ($smokeOk) {
                Remove-Item -LiteralPath $smokeLog -ErrorAction SilentlyContinue
            }
        }
    } else {
        Write-Info "SMOKE_PI=0 -- skipping Pi post-stage smoke"
    }
} else {
    Write-Info "Skipping Pi sidecar (Phase EA default). Use -IncludePi or STAGE_PI_BUNDLE=1 to stage optional Pi."
    $piDestCleanup = Join-Path $TauriResources "pi"
    if (Test-Path $piDestCleanup) {
        Write-Info "Removing leftover resources\pi\ (not bundled by default)."
        Remove-Item -Recurse -Force $piDestCleanup -ErrorAction SilentlyContinue
    }
}

# 1e. Sidecar smoke check (Social UI is verified after step 2 -- Vite dist is
# not in git, so requiring it here breaks clean checkouts).
Write-Info "Sidecar smoke check (full verify runs after Social build)..."
$sidecarOk = $true
foreach ($r in @(
    @{ Path = $nodeExe; Label = "Node.js sidecar (node.exe)" },
    @{ Path = (Join-Path $TauriResources "node/dist/src/index.js"); Label = "compiled EnvoyMesh node" },
    @{ Path = (Join-Path $TauriResources "openclaw/openclaw.mjs"); Label = "OpenClaw gateway entry" },
    @{ Path = (Join-Path $TauriResources "openclaw/dist/entry.js"); Label = "OpenClaw compiled entry.js" }
)) {
    if (Test-Path $r.Path) {
        Write-Ok $r.Label
    } else {
        Write-Fail "missing $($r.Label) at $($r.Path)"
        $sidecarOk = $false
    }
}
if ($stagePi) {
    $piCli = Join-Path $TauriResources "pi/node_modules/@earendil-works/pi-coding-agent/dist/cli.js"
    if (Test-Path $piCli) {
        Write-Ok "Pi CLI entry"
    } else {
        Write-Fail "missing Pi CLI entry at $piCli"
        $sidecarOk = $false
    }
    $piFd = Join-Path $TauriResources "pi\bin\fd.exe"
    $piRg = Join-Path $TauriResources "pi\bin\rg.exe"
    if (Test-Path $piFd) {
        Write-Ok "Pi tools (fd.exe)"
    } else {
        Write-Fail "missing Pi tools at $piFd -- run fetch-pi-tools.ps1"
        $sidecarOk = $false
    }
    if (Test-Path $piRg) {
        Write-Ok "Pi tools (rg.exe)"
    } else {
        Write-Fail "missing Pi tools at $piRg -- run fetch-pi-tools.ps1"
        $sidecarOk = $false
    }
}
if (-not $sidecarOk) {
    Write-Fail "Tauri sidecars incomplete -- see failures above."
    exit 1
}
Write-Ok "Sidecars look complete (full resource verify after Social)"
Write-Host ""

# -----------------------------------------------------------------------------
# Step 1f: Discovery E2E (parity with build-desktop.sh / npm run test:discovery)
# -----------------------------------------------------------------------------

Write-Step "1f/5  Running discovery E2E tests..."
$discExit = Invoke-ExternalQuiet npx vitest run apps/node/test/discovery-search-roundtrip.test.ts
if ($discExit -ne 0) {
    Write-Fail "discovery E2E tests failed -- aborting build. Fix tests before rebuilding."
    exit 1
}
Write-Ok "Discovery E2E passed"
Write-Host ""

# -----------------------------------------------------------------------------
# Step 1g: Kubo (only when -Full -- required by tauri.conf.full.json)
# -----------------------------------------------------------------------------

if ($Full) {
    Write-Info "Fetching Kubo sidecar into src-tauri\resources\kubo (-Full)..."
    # Native download: running fetch-kubo-sidecar.sh through WSL would fetch
    # the Linux binary, and CI runners have no WSL distribution.
    $kuboVersion = "0.32.1"  # keep in sync with scripts/fetch-kubo-sidecar.sh
    $kuboArch = if ($nodeArch -eq "arm64") { "arm64" } else { "amd64" }
    $kuboArchive = "kubo_v${kuboVersion}_windows-$kuboArch.zip"
    $kuboDest = Join-Path $TauriResources "kubo"
    $kuboExe = Join-Path $kuboDest "ipfs.exe"
    $kuboTmp = Join-Path ([System.IO.Path]::GetTempPath()) ("kubo-sidecar-" + [System.Guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Force -Path $kuboTmp, $kuboDest | Out-Null
    try {
        $kuboZip = Join-Path $kuboTmp "kubo.zip"
        $kuboFetched = $false
        foreach ($kuboUrl in @(
            "https://github.com/ipfs/kubo/releases/download/v$kuboVersion/$kuboArchive",
            "https://dist.ipfs.tech/kubo/v$kuboVersion/$kuboArchive"
        )) {
            Write-Info "Downloading $kuboUrl"
            try {
                Invoke-WebRequest -UseBasicParsing -Uri $kuboUrl -OutFile $kuboZip -TimeoutSec 600 -ErrorAction Stop
                $kuboFetched = $true
                break
            } catch {
                Write-Warn "Download failed: $($_.Exception.Message)"
            }
        }
        if (-not $kuboFetched) { throw "could not download $kuboArchive" }
        Expand-Archive -Path $kuboZip -DestinationPath $kuboTmp -Force
        Copy-Item -Force (Join-Path $kuboTmp "kubo\ipfs.exe") $kuboExe
    } catch {
        Write-Fail "Could not fetch Kubo: $($_.Exception.Message)"
        exit 1
    } finally {
        Remove-Item -Recurse -Force $kuboTmp -ErrorAction SilentlyContinue
    }
    Write-Ok "Kubo staged for full bundle"
}

# -----------------------------------------------------------------------------
# Step 2: Build Social UI (Tauri frontendDist -> apps/social/src/dist)
# Social includes family-network Settings UI + all i18n locales.
# -----------------------------------------------------------------------------

Write-Step "2/5  Building Social UI..."
# Build via workspace from repo root -- never `cd apps/social; npm install`.
# Nested install re-resolves @envoymesh/* against the public registry and 404s
# (those packages are private workspace links only).
# Also require Tauri updater JS plugins -- Social's tsc imports them for OTA.
# An older node_modules can have @envoymesh/api but miss these after a pull.
$socialDepRoots = @(
    (Join-Path $RepoRoot "node_modules\@envoymesh\api"),
    (Join-Path $RepoRoot "node_modules\@tauri-apps\plugin-updater"),
    (Join-Path $RepoRoot "node_modules\@tauri-apps\plugin-process")
)
$missingSocialDeps = @($socialDepRoots | Where-Object { -not (Test-Path $_) })
if ($missingSocialDeps.Count -gt 0) {
    Write-Info "Installing root dependencies (missing: $($missingSocialDeps -join ', '))..."
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Fail "npm install failed"
        exit 1
    }
}
Write-Info "Vite build (npm run social:build)..."
$socialExit = Invoke-ExternalQuiet npm run social:build
if ($socialExit -ne 0) {
    Write-Fail "Social UI build failed"
    exit 1
}
if (-not (Test-Path $SocialDist)) {
    Write-Fail "Social UI build did not produce $SocialDist"
    exit 1
}
Write-Ok "Social UI built at apps\social\src\dist"
Write-Host ""

# Full verify after Social. Prefer the PowerShell twin so Windows does not
# require Git Bash; fall back to the .sh via bash when the .ps1 is absent.
Write-Info "Verifying Tauri bundle resources (post-Social)..."
$verifyPs1 = Join-Path $PSScriptRoot "verify-tauri-resources.ps1"
$verifySh = Join-Path $PSScriptRoot "verify-tauri-resources.sh"
if (Test-Path $verifyPs1) {
    & $verifyPs1
    if ($LASTEXITCODE -ne 0 -and $null -ne $LASTEXITCODE) {
        Write-Fail "verify-tauri-resources.ps1 failed (exit $LASTEXITCODE)"
        exit 1
    }
} elseif (Test-Path $verifySh) {
    $bash = Get-Command bash -ErrorAction SilentlyContinue
    if (-not $bash) {
        Write-Fail "bash not found and verify-tauri-resources.ps1 missing -- sync scripts\verify-tauri-resources.ps1 or install Git for Windows"
        exit 1
    }
    $verifyExit = Invoke-BashScript -ScriptPath $verifySh
    if ($verifyExit -ne 0) {
        Write-Fail "verify-tauri-resources.sh failed (exit $verifyExit)"
        exit 1
    }
} else {
    Write-Fail "verify-tauri-resources.ps1 / .sh missing in scripts\"
    exit 1
}
Write-Host ""

& (Join-Path $PSScriptRoot "sign-windows-staged-resources.ps1")
if ($LASTEXITCODE -ne 0) {
    Write-Fail "sign-windows-staged-resources.ps1 failed (exit $LASTEXITCODE)"
    exit 1
}
$windowsSignConf = Join-Path $RepoRoot ".cache\tauri.conf.windows-sign.json"

if ($env:ENVOYMESH_STAGE_ONLY -eq "1") {
    Write-Ok "ENVOYMESH_STAGE_ONLY=1 -- resources staged and verified; skipping the Tauri build."
    exit 0
}

# -----------------------------------------------------------------------------
# Step 3: Build Tauri
# -----------------------------------------------------------------------------

Write-Step "3/5  Building Tauri desktop app..."

# Ensure the Rust toolchain is present. The user is responsible for installing
# Visual Studio Build Tools with the C++ workload -- we only check the basics.
try {
    Require-Command "cargo"
} catch {
    Write-Fail "cargo (Rust) not found. Install rustup: https://rustup.rs"
    exit 1
}
try {
    Require-Command "rustc"
} catch {
    Write-Fail "rustc not found. Install rustup: https://rustup.rs"
    exit 1
}
# If cl/link aren't on PATH, try to source vcvars64.bat from a Visual Studio
# install. VS Build Tools doesn't add MSVC to the global PATH by design, so
# this is the common case for anyone running the script from regular PowerShell.
Import-VcVarsIfNeeded
# Confirm MSVC toolchain. tauri build needs the C++ workload installed via
# Visual Studio Build Tools. We surface a warning rather than failing hard
# because the user may have a different-but-equivalent setup.
$cl = Get-Command "cl" -ErrorAction SilentlyContinue
$link = Get-Command "link" -ErrorAction SilentlyContinue
if (-not $cl -or -not $link) {
    Write-Warn "MSVC `cl`/`link` not on PATH -- install Visual Studio Build Tools 2022 with the 'Desktop development with C++' workload (https://visualstudio.microsoft.com/visual-cpp-build-tools/). Run this script from a 'Developer Command Prompt for VS 2022' if the workload is installed but cl/link still aren't found."
}

# Tauri CLI. Prefer `cargo tauri` (the cargo subcommand) when available; fall
# back to `npx tauri` (the JS wrapper). cargo install tauri-cli installs to
# %USERPROFILE%\.cargo\bin, so the next session finds it without -g.
$tauriCmd = $null
if (Get-Command "cargo-tauri" -ErrorAction SilentlyContinue) {
    $tauriCmd = "cargo"
} elseif (Get-Command "npx" -ErrorAction SilentlyContinue) {
    $tauriCmd = "npx"
} else {
    Write-Info "Installing @tauri-apps/cli globally..."
    npm install -g @tauri-apps/cli
    if ($LASTEXITCODE -ne 0) {
        Write-Fail "Could not install @tauri-apps/cli"
        exit 1
    }
    $tauriCmd = "npx"
}
# Build the tauri args.
#   -SkipMsi (default) -> --bundles nsis   (fast; hard ~2 GB installer cap)
#   -SkipMsi:$false    -> --bundles msi    (WiX; no 2 GB cap; light.exe is slow)
# Always pass an explicit --bundles value: tauri.conf.json lists nsis/dmg/appimage
# and would still pick NSIS if we only omitted the flag.
#
# Full / default config selection (mirrors apps/tauri/package.json):
#   -Full     -> --config src-tauri/tauri.conf.full.json  (Kubo; Pi not bundled)
#   default   -> tauri.conf.json (OpenClaw + EH; no Kubo; Pi not bundled)
#   -SkipPi   -> no longer forces slim (Phase EA; Pi already omitted from confs)
$tauriArgs = @("tauri", "build", "--target", "x86_64-pc-windows-msvc")
if ($SkipMsi) {
    $tauriArgs += @("--bundles", "nsis")
} else {
    $tauriArgs += @("--bundles", "msi")
    Write-Info "Installer format: WiX .msi (-SkipMsi:`$false)"
}
if ($Full) {
    $fullConf = Join-Path $TauriSrcDir "tauri.conf.full.json"
    if (-not (Test-Path $fullConf)) {
        Write-Fail "full config not found at $fullConf (cannot honor -Full)"
        exit 1
    }
    Write-Info "Full config: tauri.conf.full.json (OpenClaw + Kubo + EH; Pi not bundled)"
    $tauriArgs += @("--config", $fullConf)
} else {
    Write-Info "Default config: tauri.conf.json (OpenClaw + EH; no Kubo; Pi not bundled)"
}
if (Test-Path $windowsSignConf) {
    $tauriArgs += @("--config", $windowsSignConf)
}

Push-Location $TauriAppDir
try {
    # Install from repo root via workspace -- never plain `npm install` here.
    # Nested install walks the whole monorepo and tries to fetch private
    # @envoymesh/* packages from the public registry (E404).
    $tauriCli = @(
        (Join-Path $RepoRoot "node_modules\@tauri-apps\cli"),
        (Join-Path $TauriAppDir "node_modules\@tauri-apps\cli")
    ) | Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $tauriCli) {
        Write-Info "Installing @envoymesh/tauri dependencies (workspace from repo root)..."
        Push-Location $RepoRoot
        try {
            $niExit = Invoke-ExternalQuiet npm install -w "@envoymesh/tauri" -Stream
            if ($niExit -ne 0) {
                Write-Fail "npm install -w @envoymesh/tauri failed"
                Pop-Location
                Pop-Location
                exit 1
            }
        } finally {
            Pop-Location
        }
    }

    # (Typecheck already done in Step 1.)

    # Resource size check -- NSIS has a hard ~2 GB installer cap. When the
    # bundled tree (Node sidecar + EnvoyMesh node + OpenClaw + Pi + harness)
    # approaches that, makensis fails deep inside the build with a vague
    # "stale temp file" / mmapping error. Print size + per-dir breakdown
    # up-front. WiX (.msi via -SkipMsi:$false) has no 2 GB cap.
    $resourceBytes = 0L
    if (Test-Path $TauriResources) {
        $sum = (Get-ChildItem -Path $TauriResources -Recurse -File -ErrorAction SilentlyContinue |
                Measure-Object -Property Length -Sum -ErrorAction SilentlyContinue).Sum
        if ($null -ne $sum) { $resourceBytes = [long]$sum }
    }
    $resourceMb = [math]::Round($resourceBytes / 1MB, 1)
    Write-Info "Staged Tauri resources: $resourceMb MB"
    if ($resourceBytes -gt 1.5GB -and (Test-Path $TauriResources)) {
        Get-ChildItem -Path $TauriResources -Directory -ErrorAction SilentlyContinue | ForEach-Object {
            $dirSum = (Get-ChildItem -Path $_.FullName -Recurse -File -ErrorAction SilentlyContinue |
                Measure-Object -Property Length -Sum -ErrorAction SilentlyContinue).Sum
            if ($null -eq $dirSum) { $dirSum = 0 }
            $dirMb = [math]::Round([long]$dirSum / 1MB, 1)
            Write-Host ("    {0,-22} {1,8} MB" -f $_.Name, $dirMb)
        }
    }
    $allowLargeNsis = ($env:ENVOYMESH_ALLOW_LARGE_NSIS -eq "1")
    if ($resourceBytes -gt 1.8GB) {
        if (-not $SkipMsi) {
            Write-Warn "Resources are $resourceMb MB (>1.8 GB). Continuing with WiX .msi (no 2 GB cap)."
        } elseif ($allowLargeNsis) {
            Write-Warn "Resources are $resourceMb MB (>1.8 GB). ENVOYMESH_ALLOW_LARGE_NSIS=1 set -- continuing with NSIS (makensis may still fail)."
        } else {
            Write-Fail "Resources are $resourceMb MB (>1.8 GB). NSIS installers fail above ~2 GB."
            Write-Info "  This is total staged size (openclaw + node + pi + envoy-harness + ...), not a failed extension prune."
            Write-Info "  Other PCs that succeed either stage a smaller tree or build WiX."
            Write-Info "  Fix: re-run with -SkipMsi:`$false  (forces --bundles msi), or shrink the staged tree."
            Write-Info "  Override (not recommended): `$env:ENVOYMESH_ALLOW_LARGE_NSIS=1"
            Pop-Location
            exit 1
        }
    } elseif ($resourceBytes -gt 1.5GB -and $SkipMsi) {
        Write-Warn "Resources exceed 1.5 GB -- NSIS (2 GB hard cap) is at risk. Consider -SkipMsi:`$false (WiX) if the next build fails in makensis."
    }

    # Stream the Tauri build live. Tauri/Cargo/makensis together emit a
    # lot of output over 5-15 min, and the failure (if any) is usually
    # well above the last 30 lines. Tee-Object through -Stream means the
    # operator sees progress AND the full log lands in the temp file
    # that Invoke-ExternalQuiet preserves on failure.
    Write-Info "Tauri build (x86_64-pc-windows-msvc) -- this can take 5-15 minutes..."
    $tauriBuildExit = Invoke-ExternalQuiet $tauriCmd @tauriArgs -Stream
    if ($tauriBuildExit -ne 0) {
        Write-Fail "Tauri build failed (exit $tauriBuildExit)"
        Pop-Location
        exit 1
    }
} finally {
    Pop-Location
}
Write-Ok "Tauri build complete"
Write-Host ""

# -----------------------------------------------------------------------------
# Step 4: Publish Windows artifacts to release/
# -----------------------------------------------------------------------------

Write-Step "4/5  Publishing Windows artifacts to $Out\..."

# Tauri 2.x bundle layout. With --target x86_64-pc-windows-msvc artifacts land
# under target\x86_64-pc-windows-msvc\release\bundle\; without an explicit
# target they may land under target\release\bundle\. Search both (newest wins).
$nsisExe = Get-ChildItem -Path $TauriTarget -Recurse -Filter "*.exe" -ErrorAction SilentlyContinue |
          Where-Object { $_.FullName -match '[\\/]release[\\/]bundle[\\/]nsis[\\/][^\\/]+\.exe$' } |
          Sort-Object LastWriteTime -Descending | Select-Object -First 1
$msiMsi = Get-ChildItem -Path $TauriTarget -Recurse -Filter "*.msi" -ErrorAction SilentlyContinue |
          Where-Object { $_.FullName -match '[\\/]release[\\/]bundle[\\/]msi[\\/][^\\/]+\.msi$' } |
          Sort-Object LastWriteTime -Descending | Select-Object -First 1

# Only publish the format this run built; the other may be left from an older build.
if ($SkipMsi) { $msiMsi = $null } else { $nsisExe = $null }

if (-not $nsisExe -and -not $msiMsi) {
    Write-Fail "No NSIS .exe or MSI .msi found under $TauriTarget\"
    Write-Info "  Looked for **/release/bundle/nsis/*.exe and **/release/bundle/msi/*.msi"
    exit 1
}

if (Test-Path $windowsSignConf) {
    foreach ($bundle in @($nsisExe, $msiMsi)) {
        if ($null -eq $bundle) { continue }
        if (-not (Get-AuthenticodeSignature -LiteralPath $bundle.FullName).SignerCertificate) {
            Write-Fail "Windows signing was enabled but $($bundle.Name) is unsigned"
            exit 1
        }
    }
}

$arch = "x64"
$base = "envoymesh-desktop-${Version}-windows-${arch}"
$destDir = Join-Path $RepoRoot (Join-Path $Out $base)
$publishRoot = Join-Path $RepoRoot $Out
if (-not (Test-Path $publishRoot)) {
    New-Item -ItemType Directory -Force -Path $publishRoot | Out-Null
}
if (Test-Path $destDir) {
    Remove-Item -Recurse -Force $destDir
}
New-Item -ItemType Directory -Force -Path $destDir | Out-Null

# Drop in-app update files left from an earlier build of this version.
Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $publishRoot "latest.json")
Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $publishRoot "${base}.*.sig")

$copied = 0
foreach ($bundle in @($nsisExe, $msiMsi)) {
    if ($null -eq $bundle) { continue }
    $ext = $bundle.Extension.TrimStart('.')
    Copy-Item -Force $bundle.FullName (Join-Path $destDir $bundle.Name)
    $out = Join-Path $publishRoot ("${base}.${ext}")
    Copy-Item -Force $bundle.FullName $out
    $sizeMb = [math]::Round($bundle.Length / 1MB, 1)
    Write-Ok "${Out}\${base}.${ext} ($sizeMb MB)"
    $copied += 1
}

if ($copied -eq 0) {
    Write-Fail "No artifacts copied"
    exit 1
}
if ($nsisExe) {
    $stableExe = Join-Path $publishRoot "envoymesh-desktop.exe"
    Copy-Item -Force $nsisExe.FullName $stableExe
    $stableMb = [math]::Round($nsisExe.Length / 1MB, 1)
    Write-Ok "${Out}\envoymesh-desktop.exe ($stableMb MB -- stable mirror, gpt4people.online/EnvoyMesh/)"
}
$Published = $destDir
Write-Host ""

# -----------------------------------------------------------------------------
# Step 5: Summary
# -----------------------------------------------------------------------------

Write-Step "5/5  Build complete"
Write-Host ""
Write-Host "============================================"
Write-Host "  Release output" -ForegroundColor Cyan
Write-Host "============================================"
Write-Host ""
Write-Host "  Folder:  $Published"
Get-ChildItem -Path $publishRoot -Filter "envoymesh-desktop-${Version}-*" -ErrorAction SilentlyContinue |
    ForEach-Object { Write-Host ("  {0}  ({1:N1} MB)" -f $_.FullName, ($_.Length / 1MB)) }
Write-Host ""
Write-Host "  For in-app updates, collect every platform's installer in release\ on the"
Write-Host "  machine with the update signing key and run:"
Write-Host "    scripts/release.sh"
Write-Host ""
Write-Host "  Cargo keeps intermediates under:"
Write-Host "    $TauriTarget\"
Write-Host ""
Write-Host "  A working Windows installer is typically 150 MB - 600 MB."
Write-Host "  For headless portable drops (no UI), use .\scripts\bundle.ps1 instead."
Write-Host ""
