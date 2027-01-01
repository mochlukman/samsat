$ErrorActionPreference = 'Stop'
Import-Module WebAdministration
if (-not (Test-Path -LiteralPath "IIS:\AppPools\$env:APP_POOL_NAME")) {
    throw "Configured IIS application pool $env:APP_POOL_NAME is missing on this runner."
}

$python = $env:BACKEND_PYTHON
if (-not $python) {
    foreach ($folder in @('.venv', 'venv')) {
        $candidate = Join-Path $env:TARGET_DIR "$folder\Scripts\python.exe"
        if (Test-Path -LiteralPath $candidate -PathType Leaf) {
            $python = $candidate
            break
        }
    }
}
if (-not $python) {
    Write-Warning 'Cannot locate the site virtualenv. Set BACKEND_PYTHON to its python.exe. Skipping Python preflight. The HTTP check is still required.'
    return
}
if (-not (Test-Path -LiteralPath $python -PathType Leaf)) {
    throw 'BACKEND_PYTHON does not point to an existing python.exe on the runner.'
}
& $python -B -u "$PSScriptRoot\check_backend.py"
if ($LASTEXITCODE -ne 0) { throw "Backend preflight failed before file sync (exit $LASTEXITCODE)." }
