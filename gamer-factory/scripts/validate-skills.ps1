param(
    [Parameter(Mandatory = $false)]
    [string]$SkillsRoot = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$factoryRoot = Split-Path -Path $PSScriptRoot -Parent
if ([string]::IsNullOrWhiteSpace($SkillsRoot)) {
    $SkillsRoot = Join-Path $factoryRoot "skills"
}

if (-not (Test-Path -Path $SkillsRoot)) {
    throw "Skills root not found: $SkillsRoot"
}

$errors = New-Object System.Collections.Generic.List[string]
$warnings = New-Object System.Collections.Generic.List[string]
$skillReports = New-Object System.Collections.Generic.List[object]

$skillDirs = @(Get-ChildItem -Path $SkillsRoot -Directory | Sort-Object Name)
if ($skillDirs.Count -eq 0) {
    $errors.Add("No skill directories found in $SkillsRoot")
}

foreach ($dir in $skillDirs) {
    $skillName = $dir.Name
    $skillMdPath = Join-Path $dir.FullName "SKILL.md"
    if (-not (Test-Path $skillMdPath)) {
        $errors.Add("[$skillName] Missing SKILL.md")
        continue
    }

    $raw = Get-Content -Path $skillMdPath -Raw
    $lines = $raw -split "`r?`n"
    $lineCount = $lines.Count

    if ($lineCount -gt 180) {
        $errors.Add("[$skillName] SKILL.md has $lineCount lines (hard limit: 180)")
    } elseif ($lineCount -gt 120) {
        $warnings.Add("[$skillName] SKILL.md has $lineCount lines (recommended <= 120)")
    }

    $fmMatch = [regex]::Match($raw, "(?s)\A---\r?\n(.*?)\r?\n---")
    if (-not $fmMatch.Success) {
        $errors.Add("[$skillName] Missing or malformed YAML frontmatter")
    } else {
        $fm = $fmMatch.Groups[1].Value
        $nameMatch = [regex]::Match($fm, "(?m)^name:\s*(.+?)\s*$")
        if (-not $nameMatch.Success) {
            $errors.Add("[$skillName] Frontmatter missing 'name'")
        } else {
            $fmName = $nameMatch.Groups[1].Value.Trim("'`" ")
            if ($fmName -ne $skillName) {
                $errors.Add("[$skillName] Frontmatter name '$fmName' does not match folder '$skillName'")
            }
            if ($fmName -notmatch "^[a-z0-9-]+$") {
                $errors.Add("[$skillName] Skill name '$fmName' must match ^[a-z0-9-]+$")
            }
        }

        if ($fm -notmatch "(?m)^description:\s*\S+") {
            $errors.Add("[$skillName] Frontmatter missing non-empty 'description'")
        }
    }

    # Check relative links to references/, scripts/, assets/, examples/, resources/
    $linkMatches = [regex]::Matches($raw, "\]\(((?:references|scripts|assets|examples|resources)/[^)#\s]+)\)")
    foreach ($lm in $linkMatches) {
        $relTarget = $lm.Groups[1].Value -replace "/", "\"
        $absTarget = Join-Path $dir.FullName $relTarget
        if (-not (Test-Path $absTarget)) {
            $errors.Add("[$skillName] Broken relative link: $($lm.Groups[1].Value)")
        }
    }

    $skillReports.Add([ordered]@{
        name = $skillName
        lines = $lineCount
        linksChecked = $linkMatches.Count
    })
}

# Parse all .ps1 scripts under gamer-factory/ for syntax validity
$psFiles = @(Get-ChildItem -Path $factoryRoot -Recurse -File -Filter *.ps1)
foreach ($psFile in $psFiles) {
    [System.Management.Automation.Language.ParseError[]]$parseErrors = @()
    [System.Management.Automation.Language.Token[]]$tokens = @()
    [void][System.Management.Automation.Language.Parser]::ParseFile($psFile.FullName, [ref]$tokens, [ref]$parseErrors)
    if ($parseErrors -and $parseErrors.Count -gt 0) {
        foreach ($pe in $parseErrors) {
            $errors.Add("[$($psFile.Name):$($pe.Extent.StartLineNumber)] PowerShell parse error: $($pe.Message)")
        }
    }
}

$report = [ordered]@{
    ok = ($errors.Count -eq 0)
    skillsValidated = $skillReports.Count
    psScriptsChecked = $psFiles.Count
}
$report["skills"] = $skillReports.ToArray()
$report["warnings"] = $warnings.ToArray()
$report["errors"] = $errors.ToArray()

Write-Output ($report | ConvertTo-Json -Compress -Depth 4)

if ($errors.Count -gt 0) {
    exit 1
}
