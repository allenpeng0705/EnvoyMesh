# Stage compiled EnvoyMesh node runtime (dist + workspace packages + prod npm deps).
# Used by scripts/bundle.ps1 and Tauri staging on Windows.
param(
    [Parameter(Mandatory = $true)]
    [string]$Dest
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$Src = Join-Path $Root "apps/node/dist"

# Windows MAX_PATH helpers (OpenClaw / AWS SDK nests blow past ~260 chars).
function ConvertTo-Win32LongPath([string]$Path) {
    if ([string]::IsNullOrEmpty($Path)) { return $Path }
    if ($Path.StartsWith("\\?\")) { return $Path }
    if ($Path.StartsWith("\\")) { return "\\?\UNC\" + $Path.Substring(2) }
    return "\\?\" + $Path
}
function Remove-TreeWindowsSafe([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) { return $true }
    $resolved = (Resolve-Path -LiteralPath $Path).Path
    $long = ConvertTo-Win32LongPath $resolved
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
function Copy-TreeWindowsSafe {
    param(
        [Parameter(Mandatory = $true)][string]$Src,
        [Parameter(Mandatory = $true)][string]$Dst,
        [string[]]$ExcludeDirs = @("node_modules"),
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
    [void]$argList.Add("/XJD")
    [void]$argList.Add("/XJF")
    if ($ExcludeDirs.Count -gt 0) {
        [void]$argList.Add("/XD")
        foreach ($d in $ExcludeDirs) { [void]$argList.Add($d) }
    }
    if ($ExcludeFiles.Count -gt 0) {
        [void]$argList.Add("/XF")
        foreach ($f in $ExcludeFiles) { [void]$argList.Add($f) }
    }
    & robocopy.exe @($argList.ToArray()) | Out-Null
    if ($LASTEXITCODE -ge 8) {
        throw "robocopy failed (exit $LASTEXITCODE) copying $Src -> $Dst"
    }
    return $true
}

# Project version comes from the VERSION file at repo root (same source of
# truth as scripts/sync-version.mjs). Reading it here keeps the bundled
# node's synthetic package.json in sync without manual edits on every bump.
$versionFile = Join-Path $Root "VERSION"
$BundleVersion = "0.0.0"
if (Test-Path $versionFile) {
    $BundleVersion = (Get-Content $versionFile -Raw -ErrorAction Stop).Trim()
}
if (-not ($BundleVersion -match '^\d+\.\d+\.\d+')) {
    Write-Error "Invalid VERSION '$BundleVersion' in $versionFile"
}

if (-not (Test-Path (Join-Path $Src "src/index.js"))) {
    Write-Error "Missing $Src/src/index.js -- run: npm run node:build"
}

if (Test-Path $Dest) {
    if (-not (Remove-TreeWindowsSafe $Dest)) {
        Write-Error "Could not clear previous staged node runtime at $Dest (Windows long path). Try: cmd /c rmdir /s /q `"$Dest`""
    }
}
New-Item -ItemType Directory -Force -Path (Join-Path $Dest "node_modules") | Out-Null

Write-Host "  Copying compiled node entrypoints..."
$distDest = Join-Path $Dest "dist"
New-Item -ItemType Directory -Force -Path $distDest | Out-Null
Copy-Item -Recurse -Force "$Src/*" $distDest

@"
{
  "name": "@envoymesh/node-bundle",
  "version": "$BundleVersion",
  "type": "module",
  "private": true
}
"@ | Set-Content -Path (Join-Path $Dest "package.json") -Encoding UTF8

# Discover workspace packages dynamically. We used to hardcode a list, but
# new packages (kb-obsidian, mobile-*, openclaw-runtime) kept getting missed
# on Windows -- npm ls silently dropped them and the hardcoded list didn't
# include them. Mirror the bash twin's dynamic discovery instead.
Write-Host "  Staging @envoymesh workspace packages..."
$stagedWorkspacePkgs = 0
foreach ($pkgDir in (Get-ChildItem -Path (Join-Path $Root "packages") -Directory -ErrorAction SilentlyContinue)) {
    $pkg = $pkgDir.Name
    # packages/openclaw is pnpm-managed separately and staged as a flat
    # tree under resources/openclaw/, not as @envoymesh/openclaw.
    if ($pkg -eq "openclaw") { continue }
    $srcPkg = $pkgDir.FullName
    # Require BOTH a built dist AND a package.json. The Capacitor backup
    # removal left behind `packages/mobile-{node,storage,vault}/` shells
    # containing only an empty dist/ -- without the package.json guard
    # we crash here with "Cannot find path ... mobile-node/package.json".
    if (-not (Test-Path (Join-Path $srcPkg "dist"))) { continue }
    if (-not (Test-Path (Join-Path $srcPkg "package.json"))) { continue }
    $destPkg = Join-Path $Dest "node_modules/@envoymesh/$pkg"
    New-Item -ItemType Directory -Force -Path $destPkg | Out-Null
    Copy-Item -Force (Join-Path $srcPkg "package.json") $destPkg
    Copy-Item -Recurse -Force (Join-Path $srcPkg "dist") $destPkg
    $stagedWorkspacePkgs++
}
Write-Host "  Staged $stagedWorkspacePkgs @envoymesh workspace packages"

# ---------------------------------------------------------------------------
# Phase 8 -- wire sibling envoy-harness packages into the node's module graph.
# Mirrors scripts/stage-bundle-node-runtime.sh. apps/node statically imports
# @envoymesh/envoy-harness{,-adapter,-client,-peer}; without this step the
# packaged node crashes on first launch with ERR_MODULE_NOT_FOUND.
# ---------------------------------------------------------------------------
$envoyHarnessDir = $env:ENVOY_HARNESS_DIR
if (-not $envoyHarnessDir) {
    $envoyHarnessDir = Join-Path (Split-Path -Parent $Root) "envoy-harness"
}
$stageEnvoyHarnessIntoNode = $true
if ($env:STAGE_ENVOY_HARNESS -eq "0") {
    if ($env:ENVOYMESH_ALLOW_BROKEN_HARNESS_SKIP -eq "1") {
        Write-Host "  WARN: STAGE_ENVOY_HARNESS=0 + ENVOYMESH_ALLOW_BROKEN_HARNESS_SKIP=1 -- skipping envoy-harness in node_modules."
        Write-Host "        The packaged node has static imports of @envoymesh/envoy-harness-adapter and WILL crash on startup."
        $stageEnvoyHarnessIntoNode = $false
    } else {
        Write-Error @"
STAGE_ENVOY_HARNESS=0 is incompatible with the node's static imports of
  @envoymesh/envoy-harness{,-adapter,-client,-peer} (first launch would crash).
  Unset STAGE_ENVOY_HARNESS (default: stage), or set ENVOYMESH_ALLOW_BROKEN_HARNESS_SKIP=1
  to force a non-runnable debug bundle.
"@
    }
}

function Copy-EnvoyHarnessPkg([string]$Pkg) {
    $srcPkg = Join-Path $envoyHarnessDir "packages\$Pkg"
    $destPkg = Join-Path $Dest "node_modules\@envoymesh\$Pkg"
    $srcDist = Join-Path $srcPkg "dist"
    $srcJson = Join-Path $srcPkg "package.json"
    if (-not (Test-Path $srcDist)) {
        Write-Error "Missing dist for @envoymesh/$Pkg at $srcDist -- build the sibling monorepo first (cd $envoyHarnessDir && pnpm -F @envoymesh/$Pkg build)"
    }
    if (-not (Test-Path $srcJson)) {
        Write-Error "Missing package.json for @envoymesh/$Pkg at $srcPkg"
    }
    if (Test-Path $destPkg) { Remove-Item -Recurse -Force $destPkg }
    New-Item -ItemType Directory -Force -Path $destPkg | Out-Null
    Copy-Item -Force $srcJson $destPkg
    Copy-Item -Recurse -Force $srcDist $destPkg
    $srcSkills = Join-Path $srcPkg "skills"
    if (Test-Path $srcSkills) { Copy-Item -Recurse -Force $srcSkills $destPkg }
}

if ($stageEnvoyHarnessIntoNode) {
    Write-Host "  Staging @envoymesh/envoy-harness (and process/adapter/client/peer/tui) from sibling monorepo..."
    foreach ($pkg in @(
        "envoy-process",
        "envoy-harness",
        "envoy-harness-adapter",
        "envoy-harness-client",
        "envoy-harness-peer",
        "envoy-harness-tui"
    )) {
        $pkgPath = Join-Path $envoyHarnessDir "packages\$pkg"
        if (-not (Test-Path $pkgPath)) {
            Write-Error "ENVOY_HARNESS_DIR=$envoyHarnessDir is missing packages/$pkg. Place the sibling monorepo at $envoyHarnessDir, or set ENVOY_HARNESS_DIR."
        }
    }
    # Windows PowerShell 5.1 treats native stderr as fatal under Stop.
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    $pinMerged = @(& node (Join-Path $Root "scripts\lib\resolve-harness-pin.mjs") $envoyHarnessDir --ensure-built 2>&1)
    $pinExit = $LASTEXITCODE
    $ErrorActionPreference = $prevEap
    $pinnedHarnessDir = ""
    foreach ($item in $pinMerged) {
        if ($item -is [System.Management.Automation.ErrorRecord]) {
            Write-Host "  $($item.ToString())"
        } elseif ("$item".Trim()) {
            $pinnedHarnessDir = "$item".Trim()
        }
    }
    if ($pinExit -ne 0 -or -not $pinnedHarnessDir) {
        Write-Error "could not resolve the envoy-harness pin"
    }
    $envoyHarnessDir = $pinnedHarnessDir
    Copy-EnvoyHarnessPkg "envoy-process"
    Copy-EnvoyHarnessPkg "envoy-harness"
    Copy-EnvoyHarnessPkg "envoy-harness-adapter"
    Copy-EnvoyHarnessPkg "envoy-harness-client"
    Copy-EnvoyHarnessPkg "envoy-harness-peer"
    Copy-EnvoyHarnessPkg "envoy-harness-tui"
    Write-Host "  OK @envoymesh/envoy-{process,harness,harness-adapter,harness-client,harness-peer,harness-tui} in node_modules"

    # Explicitly stage smol-toml (unique harness dep).
    $smolDest = Join-Path $Dest "node_modules\smol-toml"
    if (-not (Test-Path $smolDest)) {
        $smolSrc = $null
        foreach ($cand in @(
            (Join-Path $envoyHarnessDir "packages\envoy-harness\node_modules\smol-toml"),
            (Join-Path $envoyHarnessDir "node_modules\smol-toml")
        )) {
            if (Test-Path $cand) {
                $item = Get-Item $cand -Force
                if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
                    $smolSrc = $item.Target
                    if (-not [IO.Path]::IsPathRooted($smolSrc)) {
                        $smolSrc = [IO.Path]::GetFullPath((Join-Path $item.DirectoryName $smolSrc))
                    }
                } else {
                    $smolSrc = $cand
                }
                break
            }
        }
        if (-not $smolSrc) {
            $pnpmDir = Join-Path $envoyHarnessDir "node_modules\.pnpm"
            if (Test-Path $pnpmDir) {
                $found = Get-ChildItem -Path $pnpmDir -Recurse -Directory -Filter "smol-toml" -ErrorAction SilentlyContinue | Select-Object -First 1
                if ($found) { $smolSrc = $found.FullName }
            }
        }
        if ($smolSrc -and (Test-Path $smolSrc)) {
            New-Item -ItemType Directory -Force -Path (Join-Path $Dest "node_modules") | Out-Null
            Copy-Item -Recurse -Force $smolSrc $smolDest
            Write-Host "  OK smol-toml staged from sibling monorepo"
        }
    }
}

Write-Host "  Staging production npm dependencies..."
# Packages excluded from the staged bundle by default (opt-in via env).
# Mirrors the bash twin -- `@anthropic-ai/claude-agent-sdk` pulls a ~267 MB
# native Claude binary only used by the in-process claudecode ext-agent
# backend. The backend lazy-loads it and degrades gracefully when missing.
# Set INCLUDE_CLAUDE_SDK=1 to bundle it again.
#
# OpenClaw (@openclaw/*) is staged under resources/openclaw/ with its own
# node_modules -- never copy those trees into resources/node (Windows
# MAX_PATH blow-ups from nested @openclaw/.../libphonenumber-js paths).
$includeClaudeSdk = if ($env:INCLUDE_CLAUDE_SDK -eq "1") { $true } else { $false }
function Test-BundleExcludedPackage([string]$name) {
    if ($name -eq "openclaw") { return $true }
    if ($name -like "@openclaw/*") { return $true }
    if ($includeClaudeSdk) { return $false }
    if ($name -eq "@anthropic-ai/claude-agent-sdk") { return $true }
    if ($name -like "@anthropic-ai/claude-agent-sdk-*") { return $true }
    return $false
}
$npmLines = @()
try {
    $npmLines = npm ls --omit=dev -w @envoymesh/node --all --parseable 2>$null
} catch {
    $npmLines = @()
}

foreach ($modPath in $npmLines) {
    if ([string]::IsNullOrWhiteSpace($modPath)) { continue }
    switch -Wildcard ($modPath) {
        "$Root" { continue }
        "$Root/apps/node" { continue }
        "$Root/node_modules/@envoymesh/node" { continue }
        "$Root/packages/*" { continue }
        "$Root/node_modules/@envoymesh/*" { continue }
    }
    if (-not (Test-Path (Join-Path $modPath "package.json"))) { continue }
    # Read package.json via PowerShell instead of `node -e` -- the `node -e`
    # form breaks on Windows because `process.argv[1]` for `node -e` is the
    # literal string "[eval]" (not the user-supplied path), so `require()`
    # throws "Cannot find module '[eval]'" and the node process exits
    # non-zero. Callers that check $LASTEXITCODE would then see a false
    # failure even though the copy below succeeded.
    $pkgJson = $null
    try {
        $pkgJson = Get-Content (Join-Path $modPath "package.json") -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
    } catch {
        continue
    }
    $pkgName = $pkgJson.name
    if ([string]::IsNullOrWhiteSpace($pkgName)) { continue }
    if ($pkgName -like "@envoymesh/*") { continue }
    if (Test-BundleExcludedPackage $pkgName) {
        Write-Host "  Skipping excluded package: $pkgName"
        continue
    }
    $destMod = Join-Path $Dest "node_modules/$pkgName"
    if (Test-Path $destMod) { continue }
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destMod) | Out-Null
    # Prefer the hoisted copy under $Root/node_modules ONLY when its
    # version matches the npm-ls path. Blindly preferring hoisted used to
    # pin uuid@10 over request's uuid@3 (breaks nat-upnp -> uuid/v4) and
    # protons-runtime@5 over @6/@7 (breaks streamMessage for network).
    $hoisted = Join-Path $Root "node_modules/$pkgName"
    if ((Test-Path $hoisted) -and (Test-Path $modPath)) {
        try {
            $hv = (Get-Content (Join-Path $hoisted "package.json") -Raw | ConvertFrom-Json).version
            $mv = (Get-Content (Join-Path $modPath "package.json") -Raw | ConvertFrom-Json).version
            if ($hv -and $mv -and ($hv -eq $mv)) { $modPath = $hoisted }
        } catch { }
    } elseif (Test-Path $hoisted) {
        $modPath = $hoisted
    }
    # Resolve pnpm/npm symlinks before copy (relative targets break when
    # relocated into the staged tree).
    $copySrc = $modPath
    $item = Get-Item $modPath -Force -ErrorAction SilentlyContinue
    if ($item -and ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        try {
            $copySrc = (Resolve-Path -LiteralPath $modPath -ErrorAction Stop).Path
        } catch {
            Write-Host "  Skipping broken/non-dir dep path for ${pkgName}: $modPath"
            continue
        }
    }
    if (-not (Test-Path $copySrc -PathType Container)) {
        Write-Host "  Skipping broken/non-dir dep path for ${pkgName}: $copySrc"
        continue
    }
    try {
        # Exclude nested node_modules -- fixpoint loop hoists deps to top-level.
        Copy-TreeWindowsSafe -Src $copySrc -Dst $destMod | Out-Null
    } catch {
        Write-Host "  WARN: failed copying ${pkgName}: $($_.Exception.Message)"
        continue
    }
}

# Safety net: scan every staged @envoymesh/* package's declared dependencies
# and copy any that are missing from the staged node_modules. This catches
# transitive deps that `npm ls --omit=dev -w @envoymesh/node` silently drops
# on Windows when peer-dep or workspace-resolution warnings cause it to emit
# partial output (PowerShell's try/catch can't distinguish partial from
# complete -- the missing packages ship and the node process crashes at
# startup with ERR_MODULE_NOT_FOUND).
#
# Without this, the bundle builds successfully but fails at runtime with
# errors like "Cannot find package 'zod' imported from .../protocol/index.js".
#
# We use a FIXPOINT LOOP: repeatedly scan every package.json in the staged
# tree (and the seed sources), copy any missing deps from the source roots,
# until no new packages are added. This handles transitive deps of any
# depth -- e.g. main-event is declared by @libp2p/interface, which itself
# is a transitive dep of @envoymesh/network. A single-pass scan misses
# these because @libp2p/interface isn't in the initial scan list; the
# fixpoint loop discovers it on the second pass after @libp2p/interface
# is staged, then discovers main-event on the third pass.
#
# Seed sources (scanned on pass 1 to bootstrap the loop):
#   - apps/node/package.json            (direct runtime deps)
# OpenClaw package.json is NOT seeded (avoids pulling @openclaw/* into the
# staged node tree / Windows MAX_PATH). But packages/openclaw/node_modules
# IS a search root so shared deps like psl (via tough-cookie/request) can
# still be located and hoisted.
# And on every pass, every staged @envoymesh/* + non-workspace package.json.
$depSearchRoots = @(
    (Join-Path $Root "node_modules"),
    (Join-Path $Root "apps/node/node_modules"),
    (Join-Path $Root "packages/openclaw/node_modules")
)
# Phase 8: envoy-harness unique deps (smol-toml) live in the sibling monorepo.
if ($stageEnvoyHarnessIntoNode) {
    foreach ($ehNm in @(
        (Join-Path $envoyHarnessDir "node_modules"),
        (Join-Path $envoyHarnessDir "packages\envoy-harness\node_modules"),
        (Join-Path $envoyHarnessDir "packages\envoy-harness-adapter\node_modules")
    )) {
        if (Test-Path $ehNm) { $depSearchRoots += $ehNm }
    }
    $pnpmDir = Join-Path $envoyHarnessDir "node_modules\.pnpm"
    if (Test-Path $pnpmDir) {
        Get-ChildItem -Path $pnpmDir -Recurse -Directory -Filter "smol-toml" -ErrorAction SilentlyContinue |
            Select-Object -First 5 |
            ForEach-Object { $depSearchRoots += $_.Parent.FullName }
    }
}
$stagedNodeModules = Join-Path $Dest "node_modules"
$seedPkgs = @()
$appsNodePkg = Join-Path $Root "apps/node/package.json"
if (Test-Path $appsNodePkg) { $seedPkgs += $appsNodePkg }

$safetyNetCopied = 0
$maxIterations = 15  # fixpoint convergence guard; nested deps add depth
for ($iter = 1; $iter -le $maxIterations; $iter++) {
    # Collect package.json files to scan this iteration: seeds + EVERY
    # staged package's package.json (recursive, including packages nested
    # inside other packages' node_modules/). We must scan nested packages
    # too -- their declared deps need to be hoisted to the top of the
    # staged tree so Node's resolver can find them. The fixpoint loop's
    # idempotency check (skip if already staged) makes this safe.
    $scanList = @()
    $scanList += $seedPkgs
    if (Test-Path $stagedNodeModules) {
        $scanList += (Get-ChildItem -Path $stagedNodeModules -Recurse -Filter "package.json" -ErrorAction SilentlyContinue |
                      Where-Object { $_.FullName -notmatch '\\node_modules\\.bin\\' }).FullName
    }
    $copiedThisIter = 0
    foreach ($pkgJsonPath in $scanList) {
        if (-not $pkgJsonPath) { continue }
        try {
            $pkgMeta = Get-Content $pkgJsonPath -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
        } catch { continue }
        # Include optionalDependencies -- sharp's @img/sharp-<platform> natives
        # live there. Skipping them ships a bundle that crashes on Windows with
        # "Could not load the sharp module using the win32-x64 runtime".
        $depNames = [System.Collections.Generic.HashSet[string]]::new()
        if ($pkgMeta.dependencies) {
            foreach ($n in @($pkgMeta.dependencies.PSObject.Properties.Name)) { [void]$depNames.Add($n) }
        }
        if ($pkgMeta.optionalDependencies) {
            foreach ($n in @($pkgMeta.optionalDependencies.PSObject.Properties.Name)) { [void]$depNames.Add($n) }
        }
        if ($depNames.Count -eq 0) { continue }
        foreach ($depName in $depNames) {
            # Skip workspace packages -- they're staged separately above.
            if ($depName -like "@envoymesh/*") { continue }
            if (Test-BundleExcludedPackage $depName) {
                Write-Host "  Skipping excluded package (safety net): $depName"
                continue
            }
            $destDep = Join-Path $stagedNodeModules $depName
            if (Test-Path $destDep) { continue }
            # Search all known node_modules locations for this dep.
            $srcDep = $null
            foreach ($nmRoot in $depSearchRoots) {
                if (-not (Test-Path $nmRoot)) { continue }
                $candidate = Join-Path $nmRoot $depName
                if (Test-Path $candidate) { $srcDep = $candidate; break }
            }
            # Nested under another package (e.g. request/node_modules/psl)
            # when not hoisted to the root of that node_modules tree.
            if (-not $srcDep) {
                $leaf = ($depName -split '/')[-1]
                foreach ($nmRoot in $depSearchRoots) {
                    if (-not (Test-Path $nmRoot)) { continue }
                    $hit = Get-ChildItem -Path $nmRoot -Recurse -Directory -Filter $leaf -ErrorAction SilentlyContinue |
                        Where-Object {
                            $_.Name -eq $leaf -and
                            (Test-Path (Join-Path $_.FullName "package.json")) -and
                            # Prefer exact scoped path match when dep is scoped.
                            (($depName -notlike "@*") -or ($_.FullName -replace '\\','/' -match ("/" + [regex]::Escape($depName) + "$")))
                        } |
                        Select-Object -First 1
                    if ($hit) { $srcDep = $hit.FullName; break }
                }
            }
            if (-not $srcDep) { continue }
            New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destDep) | Out-Null
            $copySrc = $srcDep
            $item = Get-Item $srcDep -Force -ErrorAction SilentlyContinue
            if ($item -and ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
                try {
                    $copySrc = (Resolve-Path -LiteralPath $srcDep -ErrorAction Stop).Path
                } catch {
                    Write-Host "  Skipping broken/non-dir safety-net path for ${depName}: $srcDep"
                    continue
                }
            }
            if (-not (Test-Path $copySrc -PathType Container)) {
                Write-Host "  Skipping broken/non-dir safety-net path for ${depName}: $copySrc"
                continue
            }
            try {
                Copy-TreeWindowsSafe -Src $copySrc -Dst $destDep | Out-Null
                $copiedThisIter++
            } catch {
                Write-Host "  WARN: safety-net copy failed for ${depName}: $($_.Exception.Message)"
            }
        }
    }
    $safetyNetCopied += $copiedThisIter
    if ($copiedThisIter -eq 0) { break }  # fixpoint reached
}
if ($safetyNetCopied -gt 0) {
    Write-Host "  Safety net: copied $safetyNetCopied missing deps in $iter pass(es) (npm ls dropped them)"
}

# --- Version skew fixups (Windows staging) ---------------------------------
# Copy-TreeWindowsSafe strips nested node_modules, so request loses its
# uuid@3 and resolves to hoisted uuid@10 (no ./v4 export). Likewise the
# hoisted protons-runtime@5 lacks streamMessage required by @envoymesh/network.
function Find-PkgDirByVersionPrefix([string]$Name, [string]$VersionPrefix) {
    $pnpm = Join-Path $Root "node_modules\.pnpm"
    if (Test-Path $pnpm) {
        $hit = Get-ChildItem -Path $pnpm -Directory -Filter ($Name + "@" + $VersionPrefix + "*") -ErrorAction SilentlyContinue |
            Select-Object -First 1
        if ($hit) {
            $cand = Join-Path $hit.FullName "node_modules\$Name"
            if (Test-Path (Join-Path $cand "package.json")) { return $cand }
        }
    }
    # Nested copies under other packages
    foreach ($nmRoot in $depSearchRoots) {
        if (-not (Test-Path $nmRoot)) { continue }
        $hit = Get-ChildItem -Path $nmRoot -Recurse -Directory -Filter $Name -ErrorAction SilentlyContinue |
            Where-Object {
                $pj = Join-Path $_.FullName "package.json"
                if (-not (Test-Path $pj)) { return $false }
                try {
                    $ver = (Get-Content $pj -Raw | ConvertFrom-Json).version
                    return ($ver -like ($VersionPrefix + "*"))
                } catch { return $false }
            } | Select-Object -First 1
        if ($hit) { return $hit.FullName }
    }
    return $null
}

Write-Host "  Repairing known version skews in staged node_modules..."
# 1) request needs uuid@3 (uuid/v4 subpath). Nest it under request/.
$requestDest = Join-Path $Dest "node_modules\request"
if (Test-Path $requestDest) {
    $uuid3Src = Find-PkgDirByVersionPrefix "uuid" "3."
    if ($uuid3Src) {
        $uuidNest = Join-Path $requestDest "node_modules\uuid"
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $uuidNest) | Out-Null
        if (Test-Path $uuidNest) { Remove-TreeWindowsSafe $uuidNest | Out-Null }
        try {
            Copy-TreeWindowsSafe -Src $uuid3Src -Dst $uuidNest -ExcludeDirs @() -ExcludeFiles @() | Out-Null
            Write-Host "  OK nested uuid@3 under request/node_modules (nat-upnp / uuid/v4)"
        } catch {
            Write-Host "  WARN: could not nest uuid@3 under request: $($_.Exception.Message)"
        }
    } else {
        Write-Host "  WARN: uuid@3 not found in source trees -- nat-upnp may fail uuid/v4"
    }
}
# 2) protons-runtime must export streamMessage (need @6 or @7, not @5.6).
$prDest = Join-Path $Dest "node_modules\protons-runtime"
$needsPrFix = $true
if (Test-Path (Join-Path $prDest "package.json")) {
    try {
        # Quick check: look for streamMessage in the package entry
        $prIndex = Join-Path $prDest "dist\src\index.js"
        if (-not (Test-Path $prIndex)) { $prIndex = Join-Path $prDest "dist\index.js" }
        if ((Test-Path $prIndex) -and (Select-String -Path $prIndex -Pattern "streamMessage" -Quiet)) {
            $needsPrFix = $false
        }
    } catch { }
}
if ($needsPrFix) {
    $prSrc = Find-PkgDirByVersionPrefix "protons-runtime" "6."
    if (-not $prSrc) { $prSrc = Find-PkgDirByVersionPrefix "protons-runtime" "7." }
    if ($prSrc) {
        if (Test-Path $prDest) { Remove-TreeWindowsSafe $prDest | Out-Null }
        try {
            Copy-TreeWindowsSafe -Src $prSrc -Dst $prDest -ExcludeDirs @() -ExcludeFiles @() | Out-Null
            $ver = (Get-Content (Join-Path $prDest "package.json") -Raw | ConvertFrom-Json).version
            Write-Host "  OK replaced staged protons-runtime with @$ver (streamMessage)"
        } catch {
            Write-Host "  WARN: could not replace protons-runtime: $($_.Exception.Message)"
        }
    } else {
        Write-Host "  WARN: protons-runtime@6/@7 not found -- @envoymesh/network may fail streamMessage"
    }
}
# 3) ajv-formats peers ajv@^8 (`ajv/dist/compile/codegen`). Copy-TreeWindowsSafe
# strips nested node_modules, so ajv-formats loses its nested ajv@8 and resolves
# to the hoisted ajv@6 — home node then crashes at startup with MODULE_NOT_FOUND
# and the UI stays on "Connecting to EnvoyMesh".
# Nesting ajv@8 alone is not enough: npm hoists ajv@8's deps (e.g. fast-uri) to
# the monorepo root, but the staged top-level still has ajv@6 (uri-js, not
# fast-uri). Require from ajv-formats/node_modules/ajv then fails with
# Cannot find module 'fast-uri'. Always nest ajv@8's own dependencies under
# ajv-formats/node_modules/ajv/node_modules/.
$ajvFormatsDest = Join-Path $Dest "node_modules\ajv-formats"
if (Test-Path $ajvFormatsDest) {
    $ajvNest = Join-Path $ajvFormatsDest "node_modules\ajv"
    $ajvNestOk = Test-Path (Join-Path $ajvNest "dist\compile\codegen")
    if (-not $ajvNestOk) {
        $ajv8Src = Find-PkgDirByVersionPrefix "ajv" "8."
        # Prefer the nested copy that npm already laid under source ajv-formats.
        $srcNested = Join-Path $Root "node_modules\ajv-formats\node_modules\ajv"
        if ((Test-Path (Join-Path $srcNested "package.json"))) {
            try {
                $sv = (Get-Content (Join-Path $srcNested "package.json") -Raw | ConvertFrom-Json).version
                if ($sv -like "8.*") { $ajv8Src = $srcNested }
            } catch { }
        }
        if ($ajv8Src) {
            New-Item -ItemType Directory -Force -Path (Split-Path -Parent $ajvNest) | Out-Null
            if (Test-Path $ajvNest) { Remove-TreeWindowsSafe $ajvNest | Out-Null }
            try {
                Copy-TreeWindowsSafe -Src $ajv8Src -Dst $ajvNest -ExcludeDirs @() -ExcludeFiles @() | Out-Null
                $ver = (Get-Content (Join-Path $ajvNest "package.json") -Raw | ConvertFrom-Json).version
                Write-Host "  OK nested ajv@$ver under ajv-formats/node_modules (ajv/dist/compile/codegen)"
                $ajvNestOk = $true
            } catch {
                Write-Host "  WARN: could not nest ajv@8 under ajv-formats: $($_.Exception.Message)"
            }
        } else {
            Write-Host "  WARN: ajv@8 not found -- home node may crash: Cannot find module 'ajv/dist/compile/codegen'"
        }
    }
    if ($ajvNestOk -and (Test-Path (Join-Path $ajvNest "package.json"))) {
        try {
            $ajvPkg = Get-Content (Join-Path $ajvNest "package.json") -Raw | ConvertFrom-Json
            $ajvDepNames = @()
            if ($ajvPkg.dependencies) {
                $ajvDepNames = @($ajvPkg.dependencies.PSObject.Properties.Name)
            }
            $ajvNm = Join-Path $ajvNest "node_modules"
            $nestedDeps = 0
            foreach ($depName in $ajvDepNames) {
                $depDest = Join-Path $ajvNm $depName
                if (Test-Path (Join-Path $depDest "package.json")) { continue }
                $depSrc = $null
                # Prefer a copy already nested under source ajv@8 (correct major).
                foreach ($cand in @(
                    (Join-Path $Root "node_modules\ajv-formats\node_modules\ajv\node_modules\$depName"),
                    (Join-Path $Root "node_modules\ajv-formats\node_modules\$depName"),
                    (Join-Path $Root "node_modules\$depName")
                )) {
                    if (Test-Path (Join-Path $cand "package.json")) { $depSrc = $cand; break }
                }
                if (-not $depSrc) {
                    foreach ($nmRoot in $depSearchRoots) {
                        $cand = Join-Path $nmRoot $depName
                        if (Test-Path (Join-Path $cand "package.json")) { $depSrc = $cand; break }
                    }
                }
                if (-not $depSrc) {
                    Write-Host "  WARN: ajv@8 dep '$depName' not found -- may crash: Cannot find module '$depName'"
                    continue
                }
                New-Item -ItemType Directory -Force -Path (Split-Path -Parent $depDest) | Out-Null
                try {
                    Copy-TreeWindowsSafe -Src $depSrc -Dst $depDest -ExcludeDirs @("node_modules") -ExcludeFiles @() | Out-Null
                    $nestedDeps++
                } catch {
                    Write-Host "  WARN: could not nest ajv dep ${depName}: $($_.Exception.Message)"
                }
            }
            if ($nestedDeps -gt 0) {
                Write-Host "  OK nested $nestedDeps ajv@8 deps under ajv-formats/node_modules/ajv/node_modules"
            }
        } catch {
            Write-Host "  WARN: could not nest ajv@8 dependencies: $($_.Exception.Message)"
        }
    }
}

# Sanity check: verify a handful of known-critical runtime deps are present.
# If any are missing, fail loudly rather than shipping a broken bundle.
# Each is at a different transitive depth or workspace class -- catches
# fixpoint-loop bugs, dynamic-discovery bugs, and npm ls drops.
# sharp platform natives for THIS host (must be present before packaging).
# Note: sharp@0.35 ships a separate @img/sharp-libvips-* package on darwin/linux
# only. On win32, libvips is embedded inside @img/sharp-win32-* (no sibling
# @img/sharp-libvips-win32-* in sharp's optionalDependencies).
$ridOs = if ($IsWindows -or $env:OS -match "Windows") { "win32" } elseif ($IsLinux) { "linux" } else { "darwin" }
# Prefer env vars -- RuntimeInformation.ProcessArchitecture.ToString() can throw
# "You cannot call a method on a null-valued expression" on Windows PS 5.1.
$ridCpu = "x64"
$procArch = [string]$env:PROCESSOR_ARCHITECTURE
$procArchWow = [string]$env:PROCESSOR_ARCHITEW6432
if ($procArch -match "ARM64" -or $procArchWow -match "ARM64") {
    $ridCpu = "arm64"
} elseif ($IsLinux -or $IsMacOS) {
    try {
        $unameM = (& uname -m 2>$null | Out-String).Trim()
        if ($unameM -match "arm64|aarch64") { $ridCpu = "arm64" }
    } catch { }
}
$sharpPlatformDeps = [System.Collections.Generic.List[string]]::new()
$sharpPlatformDeps.Add("@img/sharp-$ridOs-$ridCpu")
$sharpPkgJson = Join-Path $Root "node_modules/sharp/package.json"
if (-not (Test-Path $sharpPkgJson)) {
    $sharpPkgJson = Join-Path $Root "apps/node/node_modules/sharp/package.json"
}
$libvipsPkg = "@img/sharp-libvips-$ridOs-$ridCpu"
if (Test-Path $sharpPkgJson) {
    try {
        $sharpMeta = Get-Content $sharpPkgJson -Raw | ConvertFrom-Json
        if ($sharpMeta.optionalDependencies -and $sharpMeta.optionalDependencies.PSObject.Properties.Name -contains $libvipsPkg) {
            $sharpPlatformDeps.Add($libvipsPkg)
        }
    } catch { }
}
# Also require libvips when the platform package declares it (nested optionalDep).
$platformPkgJson = Join-Path $Root "node_modules/@img/sharp-$ridOs-$ridCpu/package.json"
if (-not (Test-Path $platformPkgJson)) {
    $platformPkgJson = Join-Path $Root "apps/node/node_modules/@img/sharp-$ridOs-$ridCpu/package.json"
}
if (Test-Path $platformPkgJson) {
    try {
        $platMeta = Get-Content $platformPkgJson -Raw | ConvertFrom-Json
        if ($platMeta.optionalDependencies -and $platMeta.optionalDependencies.PSObject.Properties.Name -contains $libvipsPkg) {
            if (-not $sharpPlatformDeps.Contains($libvipsPkg)) { $sharpPlatformDeps.Add($libvipsPkg) }
        }
    } catch { }
}

$criticalDeps = @(
    # Direct npm deps
    "zod", "ws", "yaml", "sharp",
    # Deep transitive deps (proves fixpoint loop ran)
    "main-event", "@libp2p/interface",
    # Workspace packages (proves dynamic discovery ran)
    "@envoymesh/kb-obsidian", "@envoymesh/openclaw-runtime", "@envoymesh/host-connect",
    # Nested-dep hoist: declared by tough-cookie which lives inside
    # request/node_modules/. Proves the loop scans nested packages.
    "psl"
) + @($sharpPlatformDeps)
if ($stageEnvoyHarnessIntoNode) {
    $criticalDeps += @(
        "@envoymesh/envoy-process",
        "@envoymesh/envoy-harness",
        "@envoymesh/envoy-harness-adapter",
        "@envoymesh/envoy-harness-client",
        "@envoymesh/envoy-harness-peer",
        "@envoymesh/envoy-harness-tui",
        "@envoymesh/agent-adapter",
        "smol-toml"
    )
}
$missing = @()
foreach ($dep in $criticalDeps) {
    if (-not (Test-Path (Join-Path $Dest "node_modules/$dep"))) {
        $missing += $dep
    }
}
# Auto-fetch plain npm canaries absent from every local search root (common
# on Windows when OpenClaw was pruned and never hoisted psl). Workspace /
# sharp natives still fail hard -- those need a real install.
if ($missing.Count -gt 0) {
    $fetchable = @($missing | Where-Object {
        $_ -notlike "@envoymesh/*" -and
        $_ -notlike "@img/*" -and
        $_ -ne "sharp" -and
        $_ -ne "smol-toml"
    })
    foreach ($dep in $fetchable) {
        Write-Host "  Fetching missing canary dep via npm: $dep"
        $tmp = Join-Path $env:TEMP ("envoymesh-pack-" + [guid]::NewGuid().ToString("N"))
        $prevEap = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        try {
            New-Item -ItemType Directory -Force -Path $tmp | Out-Null
            Push-Location $tmp
            try {
                & npm.cmd install $dep --prefix $tmp --no-save --no-fund --no-audit 2>&1 |
                    Select-Object -Last 3 |
                    ForEach-Object { Write-Host "    $_" }
                $pkgDir = Join-Path $tmp "node_modules\$(($dep -replace '/', '\'))"
                if (-not (Test-Path $pkgDir)) {
                    Write-Host "  WARN: npm install did not produce $pkgDir"
                    continue
                }
                $destDep = Join-Path $Dest "node_modules\$(($dep -replace '/', '\'))"
                New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destDep) | Out-Null
                if (Test-Path $destDep) { Remove-TreeWindowsSafe $destDep | Out-Null }
                Copy-TreeWindowsSafe -Src $pkgDir -Dst $destDep -ExcludeDirs @() -ExcludeFiles @() | Out-Null
                Write-Host "  OK fetched $dep into staged node_modules"
            } finally { Pop-Location }
        } catch {
            Write-Host "  WARN: fetch $dep failed: $($_.Exception.Message)"
        } finally {
            $ErrorActionPreference = $prevEap
            if (Test-Path $tmp) { Remove-TreeWindowsSafe $tmp | Out-Null }
        }
    }
    $missing = @($criticalDeps | Where-Object {
        -not (Test-Path (Join-Path $Dest "node_modules/$_"))
    })
}
if ($missing.Count -gt 0) {
    Write-Host ""
    Write-Host "  CRITICAL: missing runtime deps: $($missing -join ', ')" -ForegroundColor Red
    Write-Host "  These were declared in a package.json but not found in ANY of:" -ForegroundColor Red
    foreach ($root in $depSearchRoots) { Write-Host "    - $root" -ForegroundColor Red }
    Write-Host ""
    Write-Host "  Likely causes:" -ForegroundColor Yellow
    Write-Host "    1. 'npm install' did not complete successfully in the repo root" -ForegroundColor Yellow
    Write-Host "    2. The dep is nested deeper than the search roots (rare; check with 'npm ls <dep>')" -ForegroundColor Yellow
    Write-Host "    3. The dep was pruned by 'npm prune --production' but is actually needed at runtime" -ForegroundColor Yellow
    Write-Host "    4. sharp platform optionalDeps were omitted -- run: npm install --os=$ridOs --cpu=$ridCpu sharp" -ForegroundColor Yellow
    if ($stageEnvoyHarnessIntoNode) {
        Write-Host "    5. envoy-harness sibling deps missing -- run: (cd $envoyHarnessDir && pnpm install && pnpm -r build)" -ForegroundColor Yellow
    }
    Write-Host ""
    Write-Host "  Diagnostic commands:" -ForegroundColor Cyan
    foreach ($dep in $missing) {
        Write-Host "    npm ls $dep 2>&1 | head -20" -ForegroundColor Cyan
        Write-Host "    Get-ChildItem -Recurse -Filter '$dep' -Path node_modules,apps\node\node_modules,packages\openclaw\node_modules -Directory -ErrorAction SilentlyContinue | Select -First 5" -ForegroundColor Cyan
    }
    Write-Error "Critical runtime deps missing from staged tree: $($missing -join ', '). See diagnostic output above."
    exit 1
}
Write-Host "  + sharp platform packages present ($($sharpPlatformDeps -join ', '))"
if ($stageEnvoyHarnessIntoNode) {
    Write-Host "  + envoy-harness packages + smol-toml present"
}
# End-to-end import check: actually run Node's module resolver against
# every module the runtime entry imports. This catches missing modules
# that the file-existence sanity check above can't -- e.g. transitive
# deps of nested packages (psl, declared by tough-cookie which lives
# inside request/node_modules/), optional native bindings, and broken
# package.json "exports" maps. Failures here are converted from runtime
# crashes (which only surface after the user installs the bundle) into
# build-time errors with a clear list of what's missing.
$nodeExe = if ($env:ENVOYMESH_NODE_EXE) { $env:ENVOYMESH_NODE_EXE } else { "node" }
if ($stageEnvoyHarnessIntoNode) {
    Write-Host "  Staging Oasis runtime..."
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    $oasisOutput = @(& $nodeExe (Join-Path $Root "scripts\lib\oasis-runtime.mjs") stage $envoyHarnessDir $Dest 2>&1)
    $oasisExit = $LASTEXITCODE
    $ErrorActionPreference = $prevEap
    foreach ($line in $oasisOutput) { Write-Host "$line" }
    if ($oasisExit -ne 0) {
        Write-Error "could not stage the Oasis runtime"
    }
}
Write-Host "  End-to-end import check..."
$harnessProbeMods = ""
if ($stageEnvoyHarnessIntoNode) {
    $harnessProbeMods = @"

  // Phase 8 -- sibling monorepo packages (static imports in node-service-impl)
  "@envoymesh/envoy-process", "@envoymesh/envoy-harness",
  "@envoymesh/envoy-harness-adapter", "@envoymesh/envoy-harness-client",
  "@envoymesh/envoy-harness-peer", "@envoymesh/agent-adapter", "smol-toml",
"@
}
$probeScript = @"
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const mods = [
  // Direct npm deps
  "zod", "ws", "yaml", "psl", "nat-upnp", "sharp",
  // Deep transitive deps
  "main-event", "@libp2p/interface", "@multiformats/multiaddr",
  // Schema stack (ajv-formats needs nested ajv@8 + its deps e.g. fast-uri)
  "ajv-formats",
  // Workspace packages
  "@envoymesh/protocol", "@envoymesh/api", "@envoymesh/identity",
  "@envoymesh/bonds", "@envoymesh/network", "@envoymesh/vault",
  "@envoymesh/local-store", "@envoymesh/models", "@envoymesh/rag",
  "@envoymesh/ipfs-helia", "@envoymesh/openclaw-runtime",
  "@envoymesh/kb-obsidian", "@envoymesh/host-connect",$harnessProbeMods
];
let failed = 0;
for (const m of mods) {
  try {
    // Prefer CJS require for packages the home node loads via require()
    // (ajv-formats -> nested ajv@8 -> fast-uri). ESM import can hide that.
    if (m === "ajv-formats") require(m);
    else await import(m);
  } catch (e) {
    // Fail on ANY import error -- sharp throws a plain Error (not
    // ERR_MODULE_NOT_FOUND) when the platform binary is missing.
    console.error("FAIL: " + m + " -- " + (e && e.message ? e.message.split("\n")[0] : e));
    failed++;
  }
}
if (failed > 0) {
  console.error("\n" + failed + " module(s) failed to resolve. The bundle will crash at startup.");
  process.exit(1);
}
console.error("All " + mods.length + " critical imports resolved.");
"@
$probePath = Join-Path $Dest "__import_probe.mjs"
Set-Content -Path $probePath -Value $probeScript -Encoding UTF8
# IMPORTANT: the probe writes "All N imports resolved." to stderr by design
# (Node's console.error). PowerShell's `2>&1` wraps stderr as ErrorRecord
# objects, and under $ErrorActionPreference="Stop" these would trigger the
# outer try/catch in build-desktop.ps1 as if the script had failed -- even
# though the probe succeeded. We explicitly unwrap each record to a string
# via Write-Host, and read $LASTEXITCODE (not the pipeline) for the real
# pass/fail signal.
$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
try {
    Push-Location $Dest
    $probeOutput = & $nodeExe "__import_probe.mjs" 2>&1
    $probeExit = $LASTEXITCODE
    Pop-Location
    # Render each line (whether string or ErrorRecord) to the host without
    # letting ErrorRecords trigger terminating errors.
    foreach ($line in $probeOutput) {
        $text = if ($line -is [System.Management.Automation.ErrorRecord]) {
            $line.Exception.Message
        } else {
            [string]$line
        }
        Write-Host "    $text"
    }
    if ($probeExit -ne 0) {
        Write-Host "  X End-to-end import probe failed -- see FAIL lines above" -ForegroundColor Red
        Write-Host "    The node process would crash with ERR_MODULE_NOT_FOUND." -ForegroundColor Red
        exit 1
    }
} finally {
    $ErrorActionPreference = $prevEap
    Remove-Item $probePath -ErrorAction SilentlyContinue
}

$skillsSrc = Join-Path $Root "apps/node/skills"
$skillsDest = Join-Path $Dest "skills"
if (Test-Path $skillsSrc) {
    Write-Host "  Staging bundled OpenClaw skills..."
    if (Test-Path $skillsDest) { Remove-Item -Recurse -Force $skillsDest }
    Copy-Item -Recurse -Force $skillsSrc $skillsDest
} else {
    New-Item -ItemType Directory -Force -Path $skillsDest | Out-Null
}

$exampleCfg = Join-Path $Root "envoymesh.node.example.yaml"
if (Test-Path $exampleCfg) {
    Copy-Item -Force $exampleCfg (Join-Path $Dest "envoymesh.node.example.yaml")
}

# Bundled sponsor friend config. The setup wizard uses this to bootstrap
# the user's first mesh contact ("zero-step first friend"). Without it,
# the wizard shows "no sponsor configured" and auto-hello is disabled.
# Mirrors the bash twin's logic (stage real file, or copy .example if
# ENVOYMESH_COPY_SPONSOR_EXAMPLE=1 for testing).
$sponsorSrc = Join-Path $Root "bundled-sponsor-friend.json"
$sponsorExampleSrc = Join-Path $Root "bundled-sponsor-friend.json.example"
$sponsorDest = Join-Path $Dest "bundled-sponsor-friend.json"
if (Test-Path $sponsorSrc) {
    Write-Host "  Staging bundled sponsor friend config..."
    Copy-Item -Force $sponsorSrc $sponsorDest
} elseif ((Test-Path $sponsorExampleSrc) -and $env:ENVOYMESH_COPY_SPONSOR_EXAMPLE -eq "1") {
    Write-Host "  Staging sponsor friend example (ENVOYMESH_COPY_SPONSOR_EXAMPLE=1)..."
    Copy-Item -Force $sponsorExampleSrc $sponsorDest
}

# Also stage node-config.json if present (mirrors bash twin).
$nodeConfigSrc = Join-Path $Root "node-config.json"
if (Test-Path $nodeConfigSrc) {
    Write-Host "  Staging bundled node-config.json..."
    Copy-Item -Force $nodeConfigSrc (Join-Path $Dest "node-config.json")
}

# Phase 46E Path C -- seed fleet roster for first boot.
$rosterRoot = Join-Path $Root "relay-roster.json"
$rosterExample = Join-Path $Root "docs/examples/relay-roster.example.json"
$rosterDest = Join-Path $Dest "relay-roster.json"
if (Test-Path $rosterRoot) {
    Write-Host "  Staging bundled relay-roster.json (seed)..."
    Copy-Item -Force $rosterRoot $rosterDest
} elseif (Test-Path $rosterExample) {
    Write-Host "  Staging bundled relay-roster.json (from example)..."
    Copy-Item -Force $rosterExample $rosterDest
}

# Phase 50 -- stage push notification credentials into the bundle.
# These are optional secret files the operator places at the repo root
# before building. They get bundled into the exe so the home node can
# push to EnvoyGo without manual post-install file copying.
#
# Files (all optional -- push silently skips if missing):
#   push-config.json              -- credential config
#   AuthKey_*.p8                  -- APNs private key
#   serviceAccountKey.json        -- FCM service account (also accepts
#                                   firebase-service-account.json)
$pushConfigSrc = Join-Path $Root "push-config.json"
if (Test-Path $pushConfigSrc) {
    Write-Host "  Staging bundled push-config.json..."
    Copy-Item -Force $pushConfigSrc (Join-Path $Dest "push-config.json")
}
$p8Files = Get-ChildItem -Path $Root -Filter "AuthKey_*.p8" -ErrorAction SilentlyContinue
foreach ($p8File in $p8Files) {
    Write-Host "  Staging bundled APNs key: $($p8File.Name)"
    Copy-Item -Force $p8File.FullName (Join-Path $Dest $p8File.Name)
}
$fcmKeySrc = Join-Path $Root "serviceAccountKey.json"
$fcmKeyLegacy = Join-Path $Root "firebase-service-account.json"
if (Test-Path $fcmKeySrc) {
    Write-Host "  Staging bundled FCM service account JSON (serviceAccountKey.json)..."
    Copy-Item -Force $fcmKeySrc (Join-Path $Dest "serviceAccountKey.json")
} elseif (Test-Path $fcmKeyLegacy) {
    $destSa = "serviceAccountKey.json"
    if (Test-Path $pushConfigSrc) {
        try {
            $pcFcm = Get-Content -Raw $pushConfigSrc | ConvertFrom-Json
            if ($pcFcm.fcm -and $pcFcm.fcm.serviceAccountJsonPath) {
                $named = [System.IO.Path]::GetFileName([string]$pcFcm.fcm.serviceAccountJsonPath)
                if ($named) { $destSa = $named }
            }
        } catch { }
    }
    Write-Host "  Staging bundled FCM service account JSON (firebase-service-account.json -> $destSa)..."
    Copy-Item -Force $fcmKeyLegacy (Join-Path $Dest $destSa)
}
# If push-config.json names different basenames, stage those too.
if (Test-Path $pushConfigSrc) {
    try {
        $pc = Get-Content -Raw $pushConfigSrc | ConvertFrom-Json
        if ($pc.apns -and $pc.apns.keyPath) {
            $keyBase = [System.IO.Path]::GetFileName([string]$pc.apns.keyPath)
            $keySrc = Join-Path $Root $keyBase
            $keyDest = Join-Path $Dest $keyBase
            if ((Test-Path $keySrc) -and -not (Test-Path $keyDest)) {
                Write-Host "  Staging bundled APNs key ($keyBase from push-config)..."
                Copy-Item -Force $keySrc $keyDest
            }
        }
        if ($pc.fcm -and $pc.fcm.serviceAccountJsonPath) {
            $saBase = [System.IO.Path]::GetFileName([string]$pc.fcm.serviceAccountJsonPath)
            $saSrc = Join-Path $Root $saBase
            $saDest = Join-Path $Dest $saBase
            if ((Test-Path $saSrc) -and -not (Test-Path $saDest)) {
                Write-Host "  Staging bundled FCM service account JSON ($saBase from push-config)..."
                Copy-Item -Force $saSrc $saDest
            }
        }
    } catch {
        Write-Host "  ! Could not parse push-config.json for named credential paths: $($_.Exception.Message)"
    }
}

# Guard: auto-bond join-invite merge must filter circuit/LAN out of bootstrap.
# Stale packages/api/dist (pre-filter) would reintroduce the Windows 5G hang.
Write-Host "  Verifying wan-join-invite bootstrap filter in staged @envoymesh/api..."
$filterJs = Join-Path $Dest "node_modules/@envoymesh/api/dist/wan-join-invite.js"
if (-not (Test-Path $filterJs)) {
    Write-Host "  CRITICAL: missing $filterJs -- run npx tsc -b before packaging" -ForegroundColor Red
    exit 1
}
if (-not (Select-String -Path $filterJs -Pattern "isBootstrapRelayMultiaddr" -Quiet)) {
    Write-Host "  CRITICAL: staged wan-join-invite.js lacks isBootstrapRelayMultiaddr (stale dist)" -ForegroundColor Red
    Write-Host "  Rebuild with: npx tsc -b" -ForegroundColor Red
    exit 1
}
$filterProbe = Join-Path $Dest "__wan_join_filter_probe.mjs"
@'
import {
  mergeWanJoinInviteBootstrap,
  isBootstrapRelayMultiaddr,
} from "./node_modules/@envoymesh/api/dist/wan-join-invite.js";
const community =
  "/ip4/47.93.11.212/tcp/4001/p2p/12D3KooWLNR4WYWHBswe8ux5zWsy6cuGywnYPJbdbaAbbpmJMjbo";
const circuit =
  community + "/p2p-circuit/p2p/12D3KooWQsD3ougrAJjmKeevSiY2azE5CKqLjcijyYreS6fUFYCR";
const lan =
  "/ip4/192.168.3.85/tcp/64589/p2p/12D3KooWQsD3ougrAJjmKeevSiY2azE5CKqLjcijyYreS6fUFYCS";
if (typeof isBootstrapRelayMultiaddr !== "function") {
  throw new Error("isBootstrapRelayMultiaddr missing from staged wan-join-invite.js");
}
const merged = mergeWanJoinInviteBootstrap({
  bootstrapPeers: [],
  bootstrapPresets: [],
  invite: {
    v: 1,
    createdAt: "2026-07-13T00:00:00.000Z",
    targetPeerId: "12D3KooWQsD3ougrAJjmKeevSiY2azE5CKqLjcijyYreS6fUFYCR",
    targetMultiaddrs: [circuit],
    bootstrapPeers: [community, lan],
    bootstrapPresets: ["cn-relay"],
  },
});
if (merged.bootstrapPeers.length !== 1 || merged.bootstrapPeers[0] !== community) {
  throw new Error("bootstrapPeers must be community relay only, got: " + JSON.stringify(merged.bootstrapPeers));
}
if (!merged.seedAddrs.includes(circuit) || !merged.seedAddrs.includes(lan)) {
  throw new Error("seedAddrs must retain circuit + LAN dial hints");
}
if (isBootstrapRelayMultiaddr(circuit) || isBootstrapRelayMultiaddr(lan)) {
  throw new Error("circuit/LAN must not pass isBootstrapRelayMultiaddr");
}
console.log("  OK wan-join-invite bootstrap filter OK");
'@ | Set-Content -Path $filterProbe -Encoding UTF8
try {
    $nodeBin = if ($env:ENVOYMESH_NODE_EXE) { $env:ENVOYMESH_NODE_EXE } else { "node" }
    Push-Location $Dest
    & $nodeBin $filterProbe
    if ($LASTEXITCODE -ne 0) {
        Write-Host "  CRITICAL: staged @envoymesh/api failed wan-join-invite filter check" -ForegroundColor Red
        Write-Host "  Rebuild with: npx tsc -b   (do not package a stale packages/api/dist)" -ForegroundColor Red
        exit 1
    }
} finally {
    Pop-Location
    Remove-Item $filterProbe -ErrorAction SilentlyContinue
}

Write-Host "  Scrubbing build/test tooling from staged node_modules (notarization)..."
$scrubNames = @(
    'esbuild', '@esbuild', 'tsx', 'vite', 'vite-node',
    'vitest', '@vitest', 'typescript', '@typescript',
    'playwright', 'playwright-core', 'jsdom',
    'tree-sitter', 'tree-sitter-bash',
    'webpack', 'rollup', '@rollup',
    'rolldown', '@rolldown', 'rolldown-plugin-dts',
    'lightningcss', 'oxfmt', '@oxfmt', 'tsdown', '@babel'
)
$scrubbed = 0
$nmRoot = Join-Path $Dest "node_modules"
if (Test-Path $nmRoot) {
    Get-ChildItem -Path $nmRoot -Recurse -Directory -ErrorAction SilentlyContinue |
        Where-Object {
            $n = $_.Name
            if ($scrubNames -contains $n) { return $true }
            if ($n -like 'lightningcss-*') { return $true }
            return $false
        } |
        Sort-Object { $_.FullName.Length } -Descending |
        ForEach-Object {
            Remove-Item -Recurse -Force $_.FullName -ErrorAction SilentlyContinue
            $script:scrubbed++
        }
}
$mammothTest = Join-Path $Dest "node_modules\mammoth\test"
if (Test-Path $mammothTest) {
    Remove-Item -Recurse -Force $mammothTest -ErrorAction SilentlyContinue
    $scrubbed++
}
Write-Host "  OK Scrubbed $scrubbed build/test path(s) from staged node_modules"

Write-Host "  OK Node runtime staged at $Dest"
