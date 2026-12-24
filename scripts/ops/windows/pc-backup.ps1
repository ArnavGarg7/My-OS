<#
  My OS - keep a copy of the server's backups on this PC, every day. Windows/PowerShell.

  Set up once (asks nothing if it can already log in to the server):
    powershell -ExecutionPolicy Bypass -File scripts\ops\windows\pc-backup.ps1 -Install

  Other uses:
    ... pc-backup.ps1              make a copy right now
    ... pc-backup.ps1 -Status      when the last copy was made
    ... pc-backup.ps1 -ShowKey     show the key that opens the copies (keep it private)
    ... pc-backup.ps1 -Uninstall   stop the daily copy (copies already made stay)

  Each copy is one locked file. The key is kept on this PC too, protected by your Windows login. To bring a
  copy back, see docs/operations/backup.md.
#>
param(
  [switch]$Install,
  [switch]$Uninstall,
  [switch]$Status,
  [switch]$ShowKey,
  [switch]$Scheduled,
  [string]$KeyPath = "",
  [string]$Server = "ubuntu@myosarnav.duckdns.org",
  [string]$RemoteDir = "My-OS",
  [string]$Folder = (Join-Path $HOME "MyOS-Backups"),
  [int]$Keep = 7,
  [string]$At = "13:00",
  [string]$TaskName = "My OS daily backup copy"
)
$ErrorActionPreference = "Stop"
$settingsFile = Join-Path $Folder "settings.json"
$keyFile = Join-Path $Folder "key.protected"
$logFile = Join-Path $Folder "log.txt"

function Say($m) {
  Write-Host $m
  if (Test-Path $Folder) {
    Add-Content -Path $logFile -Value ("{0}  {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $m)
  }
}

# Runs ssh or scp and returns its output. Windows PowerShell treats anything these print to the error
# stream as a crash when errors are set to stop, so that is relaxed in here and the exit code decides.
function Invoke-Tool($exe, [string[]]$arguments) {
  $ErrorActionPreference = "Continue"
  $out = & $exe @arguments 2>&1 | ForEach-Object { "$_" }
  return [pscustomobject]@{ Code = $LASTEXITCODE; Lines = @($out) }
}

function Get-SshOptions($key) {
  $o = @("-o", "BatchMode=yes", "-o", "ConnectTimeout=20", "-o", "ServerAliveInterval=15",
    "-o", "StrictHostKeyChecking=accept-new")
  if ($key) { $o += @("-i", $key, "-o", "IdentitiesOnly=yes") }
  return $o
}

function Test-Login($target, $key) {
  $r = Invoke-Tool "ssh" ((Get-SshOptions $key) + @($target, "echo myos-ok"))
  return ($r.Code -eq 0 -and ($r.Lines -contains "myos-ok"))
}

# ssh refuses a key file that other Windows accounts could read, and Downloads files usually can be. So use
# a private copy.
function Copy-PrivateKey($source) {
  $dir = Join-Path $HOME ".ssh"
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $copy = Join-Path $dir "myos_backup_key"
  if ($source -ne $copy) {
    if (Test-Path $copy) { Remove-Item -Force $copy }
    Copy-Item $source $copy
  }
  $me = "{0}\{1}" -f $env:USERDOMAIN, $env:USERNAME
  Invoke-Tool "icacls" @($copy, "/inheritance:r", "/grant:r", "${me}:F") | Out-Null
  return $copy
}

function Find-Login {
  if ($KeyPath) {
    if (-not (Test-Path $KeyPath)) { throw "There is no file at $KeyPath" }
    $copy = Copy-PrivateKey $KeyPath
    if (Test-Login $Server $copy) { return @{ Server = $Server; Key = $copy } }
    throw "The server didn't accept that key."
  }
  Write-Host "Looking for the key you log in to the server with..."
  if (Test-Login $Server "") { return @{ Server = $Server; Key = "" } }
  if (Test-Login "myos" "") { return @{ Server = "myos"; Key = "" } }
  # A handful of likely files only: many wrong tries can make a server block this PC.
  $places = @((Join-Path $HOME ".ssh"), (Join-Path $HOME "Downloads"))
  $files = @($places | Where-Object { Test-Path $_ } |
      ForEach-Object { Get-ChildItem -Path $_ -File -ErrorAction SilentlyContinue } |
      Where-Object { $_.Length -lt 20000 -and $_.Extension -in @("", ".key", ".pem") } |
      Where-Object { (Get-Content $_.FullName -TotalCount 1 -ErrorAction SilentlyContinue) -match "PRIVATE KEY" } |
      Sort-Object LastWriteTime -Descending | Select-Object -First 5)
  foreach ($f in $files) {
    $copy = Copy-PrivateKey $f.FullName
    if (Test-Login $Server $copy) {
      Write-Host ("Found it: " + $f.Name)
      return @{ Server = $Server; Key = $copy }
    }
    if ($f.FullName -ne $copy) { Remove-Item -Force $copy }
  }
  throw "Couldn't log in to the server by itself. Run this again and add:  -KeyPath `"C:\path\to\your\key`""
}

function Get-Settings {
  if (-not (Test-Path $settingsFile)) { throw "Not set up yet. Run this with -Install first." }
  return (Get-Content -Raw $settingsFile | ConvertFrom-Json)
}

function Get-Copies { @(Get-ChildItem -Path $Folder -Filter "myos-*.tar.enc" -File | Sort-Object Name -Descending) }

# Keep the key that opens the copies, locked to this Windows login. Refreshed if the server's ever changes.
function Save-Key($s) {
  $r = Invoke-Tool "ssh" ((Get-SshOptions $s.Key) + @($s.Server,
      "cd '$RemoteDir' && grep -E '^MYOS_DATA_ENCRYPTION_KEY=.' .env | tail -n 1 | cut -d= -f2-"))
  $value = ($r.Lines | Select-Object -Last 1)
  if ($r.Code -ne 0 -or -not $value -or $value.Trim().Length -lt 16) {
    throw "The server has no encryption key yet. Run open-signup.sh there first."
  }
  ConvertTo-SecureString $value.Trim() -AsPlainText -Force | ConvertFrom-SecureString |
    Set-Content -Path $keyFile -Encoding ascii
}

function Copy-Backup {
  $s = Get-Settings
  Say "Asking the server for a fresh backup..."
  $r = Invoke-Tool "ssh" ((Get-SshOptions $s.Key) + @($s.Server, "cd '$RemoteDir' && bash scripts/ops/export-backup.sh"))
  $line = $r.Lines | Where-Object { $_ -match "^EXPORT (\S+) ([0-9a-f]{64}) (\d+)$" } | Select-Object -Last 1
  if ($r.Code -ne 0 -or -not $line) {
    throw ("The server couldn't make the backup: " + (($r.Lines | Select-Object -Last 3) -join " | "))
  }
  $parts = $line -split " "
  $name = "myos-{0}.tar.enc" -f (Get-Date -Format "yyyyMMdd-HHmmss")
  $final = Join-Path $Folder $name
  $part = "$final.part"

  $c = Invoke-Tool "scp" ((Get-SshOptions $s.Key) + @("-q", ("{0}:{1}/{2}" -f $s.Server, $RemoteDir, $parts[1]), $part))
  if ($c.Code -ne 0) { throw ("The download failed: " + ($c.Lines -join " | ")) }
  $hash = (Get-FileHash -Algorithm SHA256 -Path $part).Hash.ToLower()
  if ($hash -ne $parts[2]) { Remove-Item -Force $part; throw "The download arrived damaged, so it wasn't kept." }
  Move-Item $part $final
  Save-Key $s

  Get-ChildItem -Path $Folder -Filter "myos-*.part" -File | Remove-Item -Force
  Get-Copies | Select-Object -Skip $Keep | Remove-Item -Force
  Say ("SUCCESS: saved {0} ({1:N1} MB). {2} copies on this PC." -f $name, ((Get-Item $final).Length / 1MB), (Get-Copies).Count)
}

if ($Uninstall) {
  if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
  }
  Write-Host "The daily copy is off. Copies already made are still in $Folder"
  return
}

if ($Status) {
  $last = Get-Copies | Select-Object -First 1
  if ($last) { Write-Host ("Last copy: {0} ({1:N1} MB), in {2}" -f $last.LastWriteTime, ($last.Length / 1MB), $Folder) }
  else { Write-Host "No copies yet." }
  return
}

if ($ShowKey) {
  if (-not (Test-Path $keyFile)) { throw "No key saved yet. Run this with -Install first." }
  $secure = Get-Content $keyFile | ConvertTo-SecureString
  Write-Host (New-Object System.Management.Automation.PSCredential("k", $secure)).GetNetworkCredential().Password
  return
}

if ($Install) {
  if (-not (Get-Command ssh -ErrorAction SilentlyContinue)) { throw "ssh isn't installed on this PC." }
  New-Item -ItemType Directory -Force -Path $Folder | Out-Null
  $login = Find-Login
  $login | ConvertTo-Json | Set-Content -Path $settingsFile -Encoding ascii
  Copy-Backup

  # A copy of the script outside the project, so moving or deleting the project doesn't stop the backups.
  $script = Join-Path $Folder "pc-backup.ps1"
  Copy-Item -Force $PSCommandPath $script
  $action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument (
    "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`" -Scheduled -Folder `"$Folder`" -RemoteDir `"$RemoteDir`" -Keep $Keep")
  $trigger = New-ScheduledTaskTrigger -Daily -At $At
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries -RunOnlyIfNetworkAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1) `
    -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 20)
  Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings `
    -Description "Copies the My OS server's backup to this PC." -Force | Out-Null
  Say "DONE: a copy will be made every day at $At, or as soon as the PC is on after that."
  Write-Host "Copies are in $Folder"
  return
}

try {
  Copy-Backup
} catch {
  Say ("FAILED: " + $_.Exception.Message)
  $last = Get-Copies | Select-Object -First 1
  # One bad day is normal (no internet, server restarting). Several in a row need a person.
  if ($Scheduled -and (-not $last -or $last.LastWriteTime -lt (Get-Date).AddDays(-3))) {
    $shell = New-Object -ComObject WScript.Shell
    $shell.Popup("My OS hasn't been backed up to this PC for over 3 days.`n`n$($_.Exception.Message)", 0, "My OS backup", 48) | Out-Null
  }
  exit 1
}
