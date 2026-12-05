$ErrorActionPreference = 'Stop'

function Invoke-Native {
    param(
        [Parameter(Mandatory = $true)]
        [scriptblock]$Command
    )
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & $Command
    } finally {
        $ErrorActionPreference = $prev
    }
}

$Domain = 'volveralfuturo.javierborras.ar'
$LocalDist = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\dist'))
$SourceDist = if (Test-Path $LocalDist) {
    $LocalDist
} elseif (Test-Path 'r:\back-to-the-flux\game\dist') {
    'r:\back-to-the-flux\game\dist'
} else {
    '\\NBJAVIGALAXY\Repo\back-to-the-flux\game\dist'
}
$LogDir = if (Test-Path $PSScriptRoot) {
    $PSScriptRoot
} elseif (Test-Path 'r:\back-to-the-flux\game\scripts') {
    'r:\back-to-the-flux\game\scripts'
} else {
    '\\NBJAVIGALAXY\Repo\back-to-the-flux\game\scripts'
}
$SiteRoot = "C:\inetpub\$Domain"
$AppCmd = "$env:windir\system32\inetsrv\appcmd.exe"
$WacsExe = 'D:\Users\superadmin\win-acme\wacs.exe'
$LogPath = Join-Path $LogDir 'deploy-iis-le.log'

Start-Transcript -Path $LogPath -Force | Out-Null
try {
    Write-Output "=== Deploy $Domain started at $(Get-Date -Format o) ==="
    Write-Output "Source dist: $SourceDist"

    # 1. Admin check
    $principal = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
    if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        throw 'Este script debe ejecutarse con privilegios de Administrador (UAC).'
    }

    if (-not (Test-Path $SourceDist)) {
        throw "No existe el directorio de build: $SourceDist"
    }
    if (-not (Test-Path $AppCmd)) {
        throw "No se encontro appcmd.exe en: $AppCmd"
    }
    if (-not (Test-Path $WacsExe)) {
        throw "No se encontro wacs.exe en: $WacsExe"
    }

    # 2. Publish files
    Write-Output '--- Publishing static build to IIS root ---'
    if (-not (Test-Path $SiteRoot)) {
        New-Item -ItemType Directory -Path $SiteRoot -Force | Out-Null
    }

    Invoke-Native { & robocopy $SourceDist $SiteRoot /MIR /XD .well-known /NFL /NDL /NJH /NJS }
    $rc = $LASTEXITCODE
    Write-Output "Robocopy exit code: $rc"
    if ($rc -ge 8) {
        throw "Robocopy fallo con codigo $rc"
    }

    Invoke-Native { & icacls $SiteRoot /grant "IIS_IUSRS:(OI)(CI)RX" /T /Q }
    if ($LASTEXITCODE -ne 0) {
        throw "icacls fallo con codigo $LASTEXITCODE"
    }

    # 3. Configure IIS AppPool and Site
    Write-Output '--- Configuring IIS AppPool ---'
    $poolExists = Invoke-Native { & $AppCmd list apppool $Domain 2>$null }
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace(($poolExists -join ''))) {
        Invoke-Native { & $AppCmd add apppool "/name:$Domain" "/managedRuntimeVersion:" "/autoStart:true" }
        if ($LASTEXITCODE -ne 0) { throw "Error creando AppPool $Domain" }
    } else {
        Invoke-Native { & $AppCmd set apppool "/apppool.name:$Domain" "/managedRuntimeVersion:" "/autoStart:true" }
        if ($LASTEXITCODE -ne 0) { throw "Error configurando AppPool $Domain" }
    }

    $poolState = (Invoke-Native { & $AppCmd list apppool $Domain }) -join "`n"
    if ($poolState -notmatch 'state:Started') {
        Invoke-Native { & $AppCmd start apppool "/apppool.name:$Domain" }
        if ($LASTEXITCODE -ne 0) { throw "Error iniciando AppPool $Domain" }
    }

    Write-Output '--- Configuring IIS Site ---'
    $siteInfo = Invoke-Native { & $AppCmd list site $Domain 2>$null }
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace(($siteInfo -join ''))) {
        $existingIds = (Invoke-Native { & $AppCmd list site /text:id }) | ForEach-Object {
            $trimmed = $_.Trim()
            if ($trimmed -match '^\d+$') { [int]$trimmed }
        }
        $nextId = if ($existingIds) { (($existingIds | Measure-Object -Maximum).Maximum + 1) } else { 10 }
        Write-Output "Creating IIS site $Domain with ID $nextId"
        Invoke-Native { & $AppCmd add site "/name:$Domain" "/id:$nextId" "/bindings:http/*:80:$Domain" "/physicalPath:$SiteRoot" }
        if ($LASTEXITCODE -ne 0) { throw "Error creando sitio IIS $Domain" }
    } else {
        Write-Output "IIS site $Domain already exists, verifying config..."
        Invoke-Native { & $AppCmd set vdir "$Domain/" "/physicalPath:$SiteRoot" }
        if ($LASTEXITCODE -ne 0) { throw "Error actualizando physicalPath de $Domain" }
        $siteText = $siteInfo -join "`n"
        if ($siteText -notmatch [regex]::Escape("http/*:80:$Domain")) {
            Invoke-Native { & $AppCmd set site "/site.name:$Domain" "/+bindings.[protocol='http',bindingInformation='*:80:$Domain']" }
            if ($LASTEXITCODE -ne 0) { throw "Error agregando binding HTTP a $Domain" }
        }
    }

    Invoke-Native { & $AppCmd set app "$Domain/" "/applicationPool:$Domain" }
    if ($LASTEXITCODE -ne 0) { throw "Error asignando AppPool a $Domain" }

    $siteState = (Invoke-Native { & $AppCmd list site $Domain }) -join "`n"
    if ($siteState -notmatch 'state:Started') {
        Invoke-Native { & $AppCmd start site $Domain }
        if ($LASTEXITCODE -ne 0) { throw "Error iniciando sitio IIS $Domain" }
    }

    $siteId = ((Invoke-Native { & $AppCmd list site $Domain /text:id }) -join '').Trim()
    Write-Output "IIS Site ID: $siteId"
    if ($siteId -notmatch '^\d+$') {
        throw "No se pudo obtener un Site ID numerico valido: '$siteId'"
    }

    # 4. Pre-flight HTTP-01 challenge test
    Write-Output '--- Pre-flight HTTP-01 challenge test ---'
    $acmeDir = Join-Path $SiteRoot '.well-known\acme-challenge'
    if (-not (Test-Path $acmeDir)) {
        New-Item -ItemType Directory -Path $acmeDir -Force | Out-Null
    }
    $pingFile = Join-Path $acmeDir 'ping-test'
    [System.IO.File]::WriteAllText($pingFile, 'ok-acme-check', [System.Text.Encoding]::ASCII)

    try {
        Write-Output 'Testing local IIS HTTP-01...'
        $localResp = (Invoke-Native { & curl.exe -sS -i -H "Host: $Domain" "http://127.0.0.1/.well-known/acme-challenge/ping-test" }) -join "`n"
        Write-Output $localResp
        if ($LASTEXITCODE -ne 0 -or $localResp -notmatch 'HTTP/[\d\.]+ 200' -or $localResp -notmatch 'ok-acme-check') {
            throw 'Fallo el test local HTTP-01 en IIS.'
        }

        Write-Output 'Testing public HTTP-01 through Cloudflare...'
        $publicResp = (Invoke-Native { & curl.exe -sS -i "http://$Domain/.well-known/acme-challenge/ping-test" }) -join "`n"
        Write-Output $publicResp
        if ($LASTEXITCODE -ne 0 -or $publicResp -notmatch 'HTTP/[\d\.]+ 200' -or $publicResp -notmatch 'ok-acme-check') {
            throw 'Fallo el test publico HTTP-01 a traves de Cloudflare.'
        }
    } finally {
        if (Test-Path $pingFile) {
            Remove-Item $pingFile -Force -ErrorAction SilentlyContinue
        }
    }

    # 5. Issue and bind Let's Encrypt certificate via win-acme
    Write-Output '--- Checking existing certificate and IIS HTTPS binding ---'
    $siteBindings = (Invoke-Native { & $AppCmd list site $Domain }) -join "`n"
    $hasHttpsBinding = $siteBindings -match [regex]::Escape("https/*:443:$Domain")
    $existingCert = Get-ChildItem Cert:\LocalMachine\WebHosting -ErrorAction SilentlyContinue |
        Where-Object {
            $_.Subject -eq "CN=$Domain" -and
            $_.Issuer -like "*Let's Encrypt*" -and
            $_.NotAfter -gt (Get-Date).AddDays(30)
        } |
        Sort-Object NotAfter -Descending |
        Select-Object -First 1

    if ($hasHttpsBinding -and $existingCert) {
        Write-Output "Certificate already issued and bound: $($existingCert.Thumbprint) (NotAfter: $($existingCert.NotAfter))"
    } else {
        Write-Output '--- Issuing and binding Let''s Encrypt certificate via win-acme ---'
        Invoke-Native {
            & $WacsExe `
                --source manual `
                --host $Domain `
                --friendlyname $Domain `
                --validation filesystem `
                --webroot $SiteRoot `
                --store certificatestore `
                --certificatestore WebHosting `
                --installation iis `
                --installationsiteid $siteId `
                --accepttos `
                --verbose
        }
        if ($LASTEXITCODE -ne 0) {
            throw "wacs.exe fallo con codigo de salida $LASTEXITCODE"
        }
    }

    Write-Output '--- Final IIS Site State ---'
    Invoke-Native { & $AppCmd list site $Domain }

    Write-Output '--- Final WebHosting Certificate ---'
    Get-ChildItem Cert:\LocalMachine\WebHosting |
        Where-Object { $_.Subject -eq "CN=$Domain" } |
        Select-Object Subject, FriendlyName, Issuer, Thumbprint, NotBefore, NotAfter |
        Format-List

    Write-Output "=== Deploy $Domain completed successfully at $(Get-Date -Format o) ==="
}
finally {
    Stop-Transcript | Out-Null
}
