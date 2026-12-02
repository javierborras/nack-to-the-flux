param(
    [Parameter(Mandatory = $false)]
    [string]$TargetDir = "",
    [Parameter(Mandatory = $false)]
    [string]$WorkspaceDir = "",
    [Parameter(Mandatory = $false)]
    [string[]]$Skills = @(),
    [switch]$Uninstall,
    [switch]$DryRun,
    [switch]$SkipValidation,
    [switch]$Verify
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$factoryRoot = Split-Path -Path $PSScriptRoot -Parent
$skillsSourceRoot = Join-Path $factoryRoot "skills"
$validateScript = Join-Path $PSScriptRoot "validate-skills.ps1"

if (-not [string]::IsNullOrWhiteSpace($WorkspaceDir)) {
    $TargetDir = Join-Path $WorkspaceDir ".agents\skills"
} elseif ([string]::IsNullOrWhiteSpace($TargetDir)) {
    $TargetDir = Join-Path $HOME ".gemini\config\skills"
}

$availableSkills = @(Get-ChildItem -Path $skillsSourceRoot -Directory | Sort-Object Name | Select-Object -ExpandProperty Name)
if ($availableSkills.Count -eq 0) {
    throw "No skills found in $skillsSourceRoot"
}

[string[]]$selectedSkills = if (@($Skills).Count -gt 0) {
    @($Skills | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne "" })
} else {
    @($availableSkills)
}

foreach ($s in $selectedSkills) {
    if ($availableSkills -notcontains $s) {
        throw "Unknown skill '$s'. Available: $($availableSkills -join ', ')"
    }
}

if (-not $Uninstall -and -not $SkipValidation) {
    Write-Host "[1/3] Validating gamer-factory skills..." -ForegroundColor Cyan
    $valOutput = & $validateScript -SkillsRoot $skillsSourceRoot
    Write-Host "Validation: $valOutput" -ForegroundColor DarkGray
    $valJson = $valOutput | ConvertFrom-Json
    if (-not $valJson.ok) {
        throw "Validation failed. Aborting install."
    }
}

if ($Uninstall) {
    Write-Host "Uninstalling managed skills from $TargetDir..." -ForegroundColor Cyan
    foreach ($s in $selectedSkills) {
        $dest = Join-Path $TargetDir $s
        if (Test-Path $dest) {
            if ($DryRun) {
                Write-Host "[DryRun] Would remove $dest" -ForegroundColor Yellow
            } else {
                Remove-Item -Path $dest -Recurse -Force
                Write-Host "Removed $s" -ForegroundColor Green
            }
        } else {
            Write-Host "Not installed: $s" -ForegroundColor DarkGray
        }
    }
    exit 0
}

Write-Host "[2/3] Installing $(@($selectedSkills).Count) skill(s) to $TargetDir..." -ForegroundColor Cyan
if (-not (Test-Path $TargetDir)) {
    if ($DryRun) {
        Write-Host "[DryRun] Would create $TargetDir" -ForegroundColor Yellow
    } else {
        New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
    }
}

foreach ($s in $selectedSkills) {
    $src = Join-Path $skillsSourceRoot $s
    $dest = Join-Path $TargetDir $s
    if ($DryRun) {
        Write-Host "[DryRun] Would replace $dest from $src" -ForegroundColor Yellow
        continue
    }
    if (Test-Path $dest) {
        Remove-Item -Path $dest -Recurse -Force
    }
    Copy-Item -Path $src -Destination $dest -Recurse -Force
    Write-Host "Installed $s -> $dest" -ForegroundColor Green
}

if ($Verify -and -not $DryRun) {
    Write-Host "[3/3] Verifying installed SKILL.md files..." -ForegroundColor Cyan
    foreach ($s in $selectedSkills) {
        $skillFile = Join-Path (Join-Path $TargetDir $s) "SKILL.md"
        if (-not (Test-Path $skillFile)) {
            throw "Verification failed: missing $skillFile"
        }
    }
    Write-Host "Verification passed for all $(@($selectedSkills).Count) skill(s)." -ForegroundColor Green
}
