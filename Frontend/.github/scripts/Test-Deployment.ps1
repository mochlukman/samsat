$ErrorActionPreference = 'Stop'
$url = [Uri]$env:DEPLOY_URL
if (-not $url.IsAbsoluteUri -or $url.Scheme -notin @('http', 'https') -or $url.UserInfo) {
    throw 'DEPLOY_URL must be an absolute HTTP or HTTPS URL without embedded credentials.'
}

if ($url.Scheme -eq 'http') {
    Write-Warning 'HTTP demo mode. Do not use real credentials or personal data.'
}

Write-Host "Checking $($url.GetLeftPart([UriPartial]::Path)) ..."
for ($attempt = 1; $attempt -le 3; $attempt++) {
    try {
        $response = Invoke-WebRequest -Uri $url -UseBasicParsing -MaximumRedirection 0 -TimeoutSec 15
        if ($response.StatusCode -ne 200) {
            throw "Unexpected HTTP status $($response.StatusCode)."
        }
        if ($response.Content -notmatch 'id="root"') {
            throw "The response does not contain the e-SAMSAT frontend root element."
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
        if ($attempt -eq 3) { throw }
        Write-Warning "Attempt $attempt failed. Retrying in 5 seconds. $($_.Exception.Message)"
        Start-Sleep -Seconds 5
    }
}
