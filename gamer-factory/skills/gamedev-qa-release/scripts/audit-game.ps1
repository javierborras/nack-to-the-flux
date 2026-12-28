param(
    [Parameter(Mandatory = $false)]
    [string]$TargetPath = "src",
    [Parameter(Mandatory = $false)]
    [string]$ProjectDir = "",
    [switch]$FailOnHigh
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not (Test-Path -Path $TargetPath)) {
    $errObj = [ordered]@{
        ok = $false
        error = "Target path not found: $TargetPath"
        filesScanned = 0
        highIssues = 1
        mediumIssues = 0
        lowIssues = 0
        totalIssues = 1
        issues = @()
    }
    Write-Output ($errObj | ConvertTo-Json -Compress)
    exit 1
}

$targetItem = Get-Item -Path $TargetPath
$files = @()
if ($targetItem -is [System.IO.DirectoryInfo]) {
    $files = @(Get-ChildItem -Path $TargetPath -Recurse -File -Include *.ts, *.tsx, *.js, *.jsx, *.mjs, *.html)
} else {
    $files = @($targetItem)
}

if ([string]::IsNullOrWhiteSpace($ProjectDir)) {
    if ($targetItem -is [System.IO.DirectoryInfo]) {
        $candidateParent = Split-Path -Path $targetItem.FullName -Parent
        if ($candidateParent -and ((Test-Path (Join-Path $candidateParent "vite.config.ts")) -or (Test-Path (Join-Path $candidateParent "vite.config.js")))) {
            $ProjectDir = $candidateParent
        } elseif ((Test-Path (Join-Path $targetItem.FullName "vite.config.ts")) -or (Test-Path (Join-Path $targetItem.FullName "vite.config.js"))) {
            $ProjectDir = $targetItem.FullName
        }
    }
}

$rules = @(
    @{
        id = "HOT_LOOP_ALLOC_THREE"
        severity = "high"
        pattern = "new\s+THREE\.(Vector[234]|Matrix[34]|Quaternion|Color|Euler)\s*\("
        note = "Avoid Three.js object allocation in hot paths; pre-allocate scratch instances."
    },
    @{
        id = "UNCLAMPED_RAF_DT"
        severity = "high"
        pattern = "requestAnimationFrame\("
        checkGlobalMissing = "Math\.min\s*\("
        note = "Ensure frame delta time is clamped (e.g. Math.min(0.05, dt))."
    },
    @{
        id = "REACT_SETSTATE_IN_LOOP"
        severity = "high"
        pattern = "^\s*set[A-Z][A-Za-z0-9_]*\s*\("
        requireGlobal = "(useFrame\s*\(|requestAnimationFrame\s*\()"
        requireReact = "(useFrame\s*\(|useState\s*\(|from\s+['""]react['""])"
        note = "Potential React setState inside rAF/useFrame file; isolate 60 FPS state from React."
    },
    @{
        id = "DYNAMIC_LIGHT_ADD"
        severity = "medium"
        pattern = "\.add\([^)]*Light"
        note = "Avoid adding lights dynamically after init to prevent shader recompilation stutters."
    },
    @{
        id = "UNSAFE_DPR"
        severity = "medium"
        pattern = "devicePixelRatio"
        checkGlobalMissing = "Math\.min\s*\("
        note = "Cap window.devicePixelRatio with Math.min(dpr, 2) to protect mobile/4K fill-rate."
    },
    @{
        id = "DIRECT_DOM_WRITE"
        severity = "low"
        pattern = "\.(textContent|innerHTML)\s*="
        note = "Verify DOM writes are guarded by a dirty-checking HudStore cache."
    },
    @{
        id = "LEGACY_THREE_JSM_IMPORT"
        severity = "low"
        pattern = "from\s+['""]three/examples/jsm/"
        note = "Prefer official 'three/addons/...' specifier over legacy 'three/examples/jsm/...'."
    },
    @{
        id = "DEPRECATED_POSTPROCESSING"
        severity = "medium"
        pattern = "new\s+(?:THREE\.)?PostProcessing\s*\("
        note = "PostProcessing was deprecated in Three.js r183; use RenderPipeline with WebGPURenderer."
    },
    @{
        id = "WEBGPU_UNINITIALIZED"
        severity = "high"
        pattern = "new\s+(?:THREE\.)?WebGPURenderer\s*\("
        checkGlobalMissing = "(\.init\s*\(|setAnimationLoop\s*\()"
        note = "WebGPURenderer requires 'await renderer.init()' before render() or 'renderer.setAnimationLoop(...)'."
    }
)

$issues = New-Object System.Collections.Generic.List[object]
$totalBytes = 0
$totalLines = 0
$audioContextCount = 0

foreach ($file in $files) {
    $raw = Get-Content -Path $file.FullName -Raw -ErrorAction SilentlyContinue
    if ($null -eq $raw) { continue }
    $totalBytes += $file.Length
    $lines = $raw -split "`r?`n"
    $totalLines += $lines.Count

    $acMatches = [regex]::Matches($raw, "new\s+(?:window\.)?(?:AudioContext|webkitAudioContext)\s*\(")
    $audioContextCount += $acMatches.Count

    for ($i = 0; $i -lt $lines.Count; $i++) {
        $line = $lines[$i]
        foreach ($r in $rules) {
            if ($line -notmatch $r.pattern) { continue }
            if ($r.ContainsKey("checkGlobalMissing") -and ($raw -match $r.checkGlobalMissing)) { continue }
            if ($r.ContainsKey("requireGlobal") -and ($raw -notmatch $r.requireGlobal)) { continue }
            if ($r.ContainsKey("requireReact") -and ($raw -notmatch $r.requireReact)) { continue }

            $issues.Add([ordered]@{
                file = $file.Name
                line = $i + 1
                rule = $r.id
                severity = $r.severity
                note = $r.note
            })
        }
    }
}

if ($audioContextCount -gt 1) {
    $issues.Add([ordered]@{
        file = $TargetPath
        line = 1
        rule = "MULTIPLE_AUDIO_CONTEXTS"
        severity = "medium"
        note = "Detected $audioContextCount AudioContext instantiations; share a single persistent AudioContext."
    })
}

if (-not [string]::IsNullOrWhiteSpace($ProjectDir)) {
    foreach ($cfgName in @("vite.config.ts", "vite.config.js", "vite.config.mts")) {
        $cfgPath = Join-Path $ProjectDir $cfgName
        if (Test-Path $cfgPath) {
            $cfgRaw = Get-Content -Path $cfgPath -Raw
            if ($cfgRaw -notmatch "base\s*:\s*['""]\./['""]") {
                $issues.Add([ordered]@{
                    file = $cfgName
                    line = 1
                    rule = "VITE_BASE_RELATIVE"
                    severity = "medium"
                    note = "vite config lacks base: './'; relative assets can break on itch.io or subpaths."
                })
            }
            break
        }
    }
}

$highCount = @($issues | Where-Object { $_.severity -eq "high" }).Count
$mediumCount = @($issues | Where-Object { $_.severity -eq "medium" }).Count
$lowCount = @($issues | Where-Object { $_.severity -eq "low" }).Count

$report = [ordered]@{
    ok = ($highCount -eq 0)
    target = $TargetPath
    filesScanned = $files.Count
    totalLines = $totalLines
    totalKB = [math]::Round($totalBytes / 1024.0, 2)
    highIssues = $highCount
    mediumIssues = $mediumCount
    lowIssues = $lowCount
    totalIssues = $issues.Count
    issues = @($issues | Select-Object -First 30)
}

Write-Output ($report | ConvertTo-Json -Compress -Depth 4)

if ($FailOnHigh -and $highCount -gt 0) {
    exit 1
}
