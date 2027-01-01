$ErrorActionPreference = 'Stop'
$url = [Uri]$env:PING_URL
if (-not $url.IsAbsoluteUri -or $url.Scheme -notin @('http', 'https') -or $url.UserInfo) {
    throw 'PING_URL must be an absolute HTTP or HTTPS URL without embedded credentials.'
}

if ($url.Scheme -eq 'http') {
    Write-Warning 'HTTP demo mode. Do not use real credentials or personal data.'
}

function Show-LocalHealthDiagnostic([Uri]$Target) {
    try {
        Import-Module WebAdministration
        $state = (Get-WebAppPoolState -Name $env:APP_POOL_NAME).Value
        Write-Host "IIS pool $env:APP_POOL_NAME state after failed check: $state"
        $sites = @(Get-Website | Where-Object { $_.applicationPool -eq $env:APP_POOL_NAME })
        foreach ($site in $sites) {
            Write-Host "IIS site $($site.Name) state: $($site.State)"
        }

        if (-not (Get-Command curl.exe -ErrorAction SilentlyContinue)) {
            Write-Warning 'curl.exe missing. Cannot check the local binding.'
            return
        }
        # Keep the hostname, Host header, SNI and certificate checks. Only change
        # the connection address. The public endpoint still has to pass.
        $binding = '{0}:{1}:127.0.0.1' -f $Target.DnsSafeHost, $Target.Port
        $file = [System.IO.Path]::GetTempFileName()
        try {
            $status = & curl.exe --silent --noproxy '*' --resolve $binding --max-time 8 --max-filesize 65536 --output $file --write-out '%{http_code}' $Target.AbsoluteUri
            $exitCode = $LASTEXITCODE
            $global:LASTEXITCODE = 0
            if ($exitCode -ne 0) {
                Write-Warning "Loopback check failed (curl $exitCode). Check IIS bindings, proxy target and Python startup logs."
            } elseif ($status -eq '200') {
                $local = Get-Content -LiteralPath $file -Raw | ConvertFrom-Json
                if ($local.service -eq 'esamsat-api' -and $local.status -eq 'ok') {
                    Write-Warning 'Local API responded OK while public check failed. Check runner DNS, proxy, public routing and the configured health URL.'
                } else {
                    Write-Warning 'Loopback returned 200 from an unexpected service. Check IIS site bindings.'
                }
            } else {
                Write-Warning "IIS loopback returned HTTP $status. Check the host binding, application path and Python worker."
            }
        } finally {
            Remove-Item -LiteralPath $file -Force
        }
    } catch {
        Write-Warning 'Local IIS diagnostic unavailable. Check the application pool and worker startup logs on the runner.'
    }
}

Write-Host "Checking $($url.GetLeftPart([UriPartial]::Path)) ..."
for ($attempt = 1; $attempt -le 3; $attempt++) {
    try {
        $response = Invoke-WebRequest -Uri $url -UseBasicParsing -MaximumRedirection 0 -TimeoutSec 15
        if ($response.StatusCode -ne 200) {
            throw "Unexpected HTTP status $($response.StatusCode)."
        }
        $body = $response.Content | ConvertFrom-Json
        if ($body.service -ne 'esamsat-api' -or $body.status -ne 'ok') {
            throw "Expected the e-SAMSAT API health response. Check the URL and IIS routing."
        }
        Write-Host 'Deployment check passed.'
        break
    } catch {
        $errorDetail = $_.Exception
        while ($null -ne $errorDetail) {
            if ($errorDetail -is [System.Net.WebException] -and
                $errorDetail.Status -in @('TrustFailure', 'SecureChannelFailure')) {
                throw "TLS validation failed for $($url.Host). Check the HTTPS hostname, SNI binding, certificate names, validity and trust chain. $($errorDetail.Message)"
            }
            $errorDetail = $errorDetail.InnerException
        }
        if ($attempt -eq 3) {
            Show-LocalHealthDiagnostic -Target $url
            throw
        }
        Write-Warning "Attempt $attempt failed. Retrying in 5 seconds. $($_.Exception.Message)"
        Start-Sleep -Seconds 5
    }
}
