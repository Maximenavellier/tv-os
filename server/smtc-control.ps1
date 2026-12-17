param(
  [ValidateSet('toggle', 'next', 'prev', 'seek')]
  [string]$Action = 'toggle',
  [double]$PositionSec = 0
)

$ErrorActionPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime] | Out-Null

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

function AwaitWinRt($WinRtTask, $ResultType) {
  if ($null -eq $WinRtTask) { return $null }
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(3000) | Out-Null
  if ($netTask.IsCompleted) { return $netTask.Result }
  return $null
}

$mgr = AwaitWinRt ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
if ($null -eq $mgr) { exit 1 }

$sessions = $mgr.GetSessions()
$candidates = @()
foreach ($s in $sessions) {
  $props = AwaitWinRt ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
  if ($null -eq $props) { continue }
  $t = [string]$props.Title
  $a = [string]$props.Artist
  if (-not $t -and -not $a) { continue }
  if ($t -eq 'Capture Audio Live' -or $t -like '*TV OS*') { continue }
  $pb = $s.GetPlaybackInfo()
  $st = if ($null -ne $pb) { $pb.PlaybackStatus.ToString() } else { 'Stopped' }
  $candidates += [PSCustomObject]@{ Session = $s; Status = $st }
}

$target = ($candidates | Where-Object { $_.Status -eq 'Playing' } | Select-Object -First 1).Session
if ($null -eq $target -and $candidates.Count -gt 0) {
  $target = $candidates[0].Session
}
if ($null -eq $target) { exit 1 }

if ($Action -eq 'toggle') {
  AwaitWinRt ($target.TryTogglePlayPauseAsync()) ([bool]) | Out-Null
} elseif ($Action -eq 'next') {
  AwaitWinRt ($target.TrySkipNextAsync()) ([bool]) | Out-Null
} elseif ($Action -eq 'prev') {
  AwaitWinRt ($target.TrySkipPreviousAsync()) ([bool]) | Out-Null
} elseif ($Action -eq 'seek') {
  $ticks = [int64]([math]::Max(0, $PositionSec) * 10000000)
  AwaitWinRt ($target.TryChangePlaybackPositionAsync($ticks)) ([bool]) | Out-Null
}
