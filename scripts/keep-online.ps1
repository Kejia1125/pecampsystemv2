$ErrorActionPreference = "Continue"

$root = Split-Path -Parent $PSScriptRoot
$cloudflared = Join-Path $root "tools\cloudflared.exe"
$dataDir = Join-Path $root "data"
$urlFile = Join-Path $dataDir "public-url.txt"
$lockFile = Join-Path $dataDir "keep-online.lock"
$keepLog = Join-Path $dataDir "keep-online.log"
$tunnelLog = Join-Path $dataDir "tunnel.log"
$tunnelOut = Join-Path $dataDir "tunnel.out.log"
$envFile = Join-Path $root ".env.local"
$localUrl = "http://localhost:3000/"

New-Item -ItemType Directory -Force -Path $dataDir | Out-Null

function Write-KeepLog([string]$message) {
  $line = "{0} {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $message
  Add-Content -Path $keepLog -Value $line
}

function Test-HttpOk([string]$url) {
  try {
    $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 15
    return ($response.StatusCode -eq 200)
  } catch {
    return $false
  }
}

function Test-PublicTunnelUrl([string]$url) {
  return ($url -match "^https://(?!api\.)[a-z0-9-]+(?:\.[a-z0-9-]+)*\.trycloudflare\.com$")
}

function Get-TunnelUrlFromLog([string]$text) {
  $matches = [regex]::Matches($text, "https://(?!api\.)[a-z0-9-]+(?:\.[a-z0-9-]+)*\.trycloudflare\.com")
  if ($matches.Count -eq 0) { return $null }
  return $matches[$matches.Count - 1].Value.TrimEnd("/")
}

function Get-PublicUrl {
  if (Test-Path $urlFile) {
    $value = (Get-Content -Path $urlFile -Raw).Trim()
    if ($value -and (Test-PublicTunnelUrl $value.TrimEnd("/"))) { return $value.TrimEnd("/") }
  }
  return $null
}

function Set-PublicUrl([string]$url) {
  $clean = $url.Trim().TrimEnd("/")
  Set-Content -Path $urlFile -Value $clean
  if (Test-Path $envFile) {
    $lines = Get-Content -Path $envFile
    $updated = $false
    $lines = $lines | ForEach-Object {
      if ($_ -match "^APP_URL=") {
        $updated = $true
        "APP_URL=$clean"
      } else {
        $_
      }
    }
    if (-not $updated) { $lines += "APP_URL=$clean" }
    Set-Content -Path $envFile -Value $lines
  }
}

function Get-NextListenerPid {
  $line = netstat -ano | Select-String ":3000" | Select-String "LISTENING" | Select-Object -First 1
  if (-not $line) { return $null }
  $parts = ($line.ToString() -split "\s+") | Where-Object { $_ }
  return [int]$parts[-1]
}

function Stop-NextServer {
  $listenerPid = Get-NextListenerPid
  if ($listenerPid) {
    Write-KeepLog "Stopping Next.js listener PID $listenerPid"
    Stop-Process -Id $listenerPid -Force -ErrorAction SilentlyContinue
  }
  Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -and ($_.CommandLine -match "next start" -or $_.CommandLine -match "npm run start") } |
    ForEach-Object {
      Write-KeepLog "Stopping Next.js process PID $($_.ProcessId)"
      Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
    }
  Start-Sleep -Seconds 2
}

function Start-NextServer {
  if (Test-HttpOk $localUrl) { return }
  Write-KeepLog "Starting Next.js production server"
  Start-Process -FilePath "npm.cmd" -ArgumentList "run","start" -WorkingDirectory $root -WindowStyle Hidden | Out-Null
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 1
    if (Test-HttpOk $localUrl) {
      Write-KeepLog "Next.js is responding on port 3000"
      return
    }
  }
  Write-KeepLog "Next.js did not become ready"
}

function Restart-NextServer {
  Stop-NextServer
  Start-NextServer
}

function Stop-Tunnels {
  Get-Process -Name "cloudflared" -ErrorAction SilentlyContinue | ForEach-Object {
    Write-KeepLog "Stopping cloudflared PID $($_.Id)"
    Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue
  }
  Start-Sleep -Seconds 1
}

function Start-PublicTunnel {
  if (-not (Test-Path $cloudflared)) {
    Write-KeepLog "cloudflared.exe is missing"
    return $null
  }

  Stop-Tunnels
  if (Test-Path $tunnelLog) { Remove-Item $tunnelLog -Force -ErrorAction SilentlyContinue }
  if (Test-Path $tunnelOut) { Remove-Item $tunnelOut -Force -ErrorAction SilentlyContinue }

  Write-KeepLog "Starting a new public tunnel"
  Start-Process -FilePath $cloudflared -ArgumentList @("tunnel","--url","http://localhost:3000","--protocol","http2") -WorkingDirectory $root -RedirectStandardError $tunnelLog -RedirectStandardOutput $tunnelOut -WindowStyle Hidden | Out-Null

  for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Seconds 1
    $text = ""
    if (Test-Path $tunnelLog) { $text += Get-Content -Path $tunnelLog -Raw -ErrorAction SilentlyContinue }
    if (Test-Path $tunnelOut) { $text += Get-Content -Path $tunnelOut -Raw -ErrorAction SilentlyContinue }
    $url = Get-TunnelUrlFromLog $text
    if ($url) {
      Set-PublicUrl $url
      Write-KeepLog "Public URL is $url"
      Restart-NextServer
      for ($j = 0; $j -lt 20; $j++) {
        if (Test-HttpOk $url) { return $url }
        Start-Sleep -Seconds 1
      }
      return $url
    }
  }

  Write-KeepLog "Tunnel URL was not created"
  return $null
}

if (Test-Path $lockFile) {
  $existingPid = (Get-Content -Path $lockFile -ErrorAction SilentlyContinue | Select-Object -First 1)
  if ($existingPid -and (Get-Process -Id $existingPid -ErrorAction SilentlyContinue)) {
    Write-KeepLog "Keep-online is already running as PID $existingPid"
    exit 0
  }
}
Set-Content -Path $lockFile -Value $PID

try {
  $signature = @"
[DllImport("kernel32.dll")]
public static extern uint SetThreadExecutionState(uint esFlags);
"@
  $power = Add-Type -MemberDefinition $signature -Name KeepOnlinePower -Namespace Win32 -PassThru
  [void]$power::SetThreadExecutionState([uint32]2147483649)
} catch {
  Write-KeepLog "Could not keep the computer awake"
}

Write-KeepLog "Keep-online started"
$publicFailCount = 0

while ($true) {
  try {
    if (-not (Test-HttpOk $localUrl)) {
      Write-KeepLog "Local site is down"
      Start-NextServer
    }

    $publicUrl = Get-PublicUrl
    $tunnelAlive = [bool](Get-Process -Name "cloudflared" -ErrorAction SilentlyContinue)
    $publicOk = $false
    if ($publicUrl) { $publicOk = Test-HttpOk $publicUrl }

    if ($publicOk) {
      $publicFailCount = 0
    } else {
      $publicFailCount++
    }

    if (-not $tunnelAlive -or -not $publicUrl -or $publicFailCount -ge 3) {
      Write-KeepLog "Public site is down; recreating tunnel"
      [void](Start-PublicTunnel)
      $publicFailCount = 0
    }
  } catch {
    Write-KeepLog ("Keep-online error: " + $_.Exception.Message)
  }

  Start-Sleep -Seconds 20
}
