param(
    [Parameter(Mandatory = $false)]
    [string]$ProjectDir = ".",
    [Parameter(Mandatory = $false)]
    [string]$OutZip = "release-web.zip",
    [ValidateSet("itch", "pages", "static")]
    [string]$Platform = "itch",
    [switch]$SkipAudit,
    [switch]$SkipBuild
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$resolvedProject = (Resolve-Path -Path $ProjectDir).Path
$auditScript = Join-Path $PSScriptRoot "audit-game.ps1"

Write-Host "[1/5] Checking Vite relative base config ($Platform)..." -ForegroundColor Cyan
$viteConfigPath = $null
foreach ($cfgName in @("vite.config.ts", "vite.config.js", "vite.config.mts")) {
    $candidate = Join-Path $resolvedProject $cfgName
    if (Test-Path $candidate) {
        $viteConfigPath = $candidate
        break
    }
}

if ($viteConfigPath) {
    $viteCfg = Get-Content -Path $viteConfigPath -Raw
    if ($viteCfg -notmatch "base\s*:\s*['""]\./['""]") {
        $msg = "$((Split-Path $viteConfigPath -Leaf)) does not declare base: './'. Assets can fail on itch.io or subpath hosts."
        if ($Platform -eq "itch") {
            throw $msg
        } else {
            Write-Warning $msg
        }
    }
} else {
    Write-Warning "No vite.config.* found in $resolvedProject"
}

Write-Host "[2/5] Running static audit..." -ForegroundColor Cyan
$srcDir = Join-Path $resolvedProject "src"
if (-not $SkipAudit -and (Test-Path $srcDir) -and (Test-Path $auditScript)) {
    $auditJson = & $auditScript -TargetPath $srcDir -ProjectDir $resolvedProject
    Write-Host "Audit summary: $auditJson" -ForegroundColor DarkGray
} elseif ($SkipAudit) {
    Write-Host "Audit skipped (-SkipAudit)." -ForegroundColor Yellow
}

Write-Host "[3/5] Running production build..." -ForegroundColor Cyan
if (-not $SkipBuild) {
    Push-Location $resolvedProject
    try {
        & npm run build
        if ($LASTEXITCODE -ne 0) {
            throw "npm run build failed with exit code $LASTEXITCODE"
        }
    } finally {
        Pop-Location
    }
} else {
    Write-Host "Build skipped (-SkipBuild)." -ForegroundColor Yellow
}

Write-Host "[4/5] Verifying dist/index.html portability..." -ForegroundColor Cyan
$distDir = Join-Path $resolvedProject "dist"
$indexHtml = Join-Path $distDir "index.html"
if (-not (Test-Path $indexHtml)) {
    throw "Missing build output: $indexHtml"
}

$htmlRaw = Get-Content -Path $indexHtml -Raw
if ($htmlRaw -match "(?:src|href)\s*=\s*['""]/assets/") {
    $absMsg = "dist/index.html contains root-absolute /assets/ URLs. Set base: './' in vite.config."
    if ($Platform -eq "itch") {
        throw $absMsg
    } else {
        Write-Warning $absMsg
    }
}

Write-Host "[5/5] Packaging dist/* into $OutZip..." -ForegroundColor Cyan
$outZipResolved = if ([System.IO.Path]::IsPathRooted($OutZip)) {
    $OutZip
} else {
    Join-Path $resolvedProject $OutZip
}

if (Test-Path $outZipResolved) {
    Remove-Item -Path $outZipResolved -Force
}

$distItems = Get-ChildItem -Path $distDir -Force
if ($distItems.Count -eq 0) {
    throw "dist/ is empty; nothing to package."
}

Compress-Archive -Path (Join-Path $distDir "*") -DestinationPath $outZipResolved -CompressionLevel Optimal

$zipInfo = Get-Item -Path $outZipResolved
$zipKB = [math]::Round($zipInfo.Length / 1024.0, 2)
Write-Host "Release verified and packaged: $($zipInfo.FullName) ($zipKB KB)" -ForegroundColor Green
