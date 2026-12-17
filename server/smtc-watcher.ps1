$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.IRandomAccessStreamWithContentType,Windows.Storage.Streams,ContentType=WindowsRuntime] | Out-Null

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]

$asStreamMethod = [System.IO.WindowsRuntimeStreamExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsStreamForRead' -and $_.GetParameters().Count -eq 1
} | Select-Object -First 1

function AwaitWinRt($WinRtTask, $ResultType) {
  if ($null -eq $WinRtTask) { return $null }
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(3000) | Out-Null
  if ($netTask.IsCompleted) { return $netTask.Result }
  return $null
}

function ReadThumbnailBase64($thumbRef) {
  if ($null -eq $thumbRef) { return $null }
  try {
    $stream = AwaitWinRt ($thumbRef.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
    if ($null -eq $stream) { return $null }
    $mime = [string]$stream.ContentType
    if (-not $mime) { $mime = 'image/png' }
    $netStream = $asStreamMethod.Invoke($null, @($stream))
    $ms = New-Object System.IO.MemoryStream
    $netStream.CopyTo($ms)
    $bytes = $ms.ToArray()
    $netStream.Dispose()
    $ms.Dispose()
    if ($bytes.Length -eq 0) { return $null }
    return @{
      b64 = [Convert]::ToBase64String($bytes)
      mime = $mime
    }
  } catch {
    return $null
  }
}

$mgr = AwaitWinRt ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$lastTrackKey = ''

while ($true) {
  try {
    if ($null -eq $mgr) {
      $mgr = AwaitWinRt ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
    }

    $chosen = $null
    $chosenProps = $null
    $chosenStatus = ''

    if ($null -ne $mgr) {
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
        $candidates += [PSCustomObject]@{
          Session = $s
          Props = $props
          Status = $st
        }
      }

      $playing = $candidates | Where-Object { $_.Status -eq 'Playing' } | Select-Object -First 1
      if ($null -ne $playing) {
        $chosen = $playing.Session
        $chosenProps = $playing.Props
        $chosenStatus = $playing.Status
      } elseif ($candidates.Count -gt 0) {
        $chosen = $candidates[0].Session
        $chosenProps = $candidates[0].Props
        $chosenStatus = $candidates[0].Status
      }
    }

    if ($null -ne $chosen -and $null -ne $chosenProps) {
      $title = [string]$chosenProps.Title
      $artist = [string]$chosenProps.Artist
      $album = [string]$chosenProps.AlbumTitle
      $app = [string]$chosen.SourceAppUserModelId
      $tl = $chosen.GetTimelineProperties()
      $durSec = if ($null -ne $tl) { [math]::Max(0, [math]::Round($tl.EndTime.TotalSeconds, 1)) } else { 0 }
      $posSec = 0
      if ($null -ne $tl) {
        $rawPos = $tl.Position.TotalSeconds
        if ($chosenStatus -eq 'Playing' -and $tl.LastUpdatedTime.Year -gt 2000) {
          $elapsed = ([DateTimeOffset]::UtcNow - $tl.LastUpdatedTime).TotalSeconds
          if ($elapsed -gt 0 -and $elapsed -lt 86400) {
            $rawPos += $elapsed
          }
        }
        if ($durSec -gt 0 -and $rawPos -gt $durSec) {
          $rawPos = $durSec
        }
        $posSec = [math]::Max(0, [math]::Round($rawPos, 1))
      }

      $trackKey = "$title|$artist|$album"
      $thumbB64 = $null
      $thumbMime = $null
      if ($trackKey -ne $lastTrackKey) {
        $lastTrackKey = $trackKey
        $thumbObj = ReadThumbnailBase64 $chosenProps.Thumbnail
        if ($null -ne $thumbObj) {
          $thumbB64 = $thumbObj.b64
          $thumbMime = $thumbObj.mime
        }
      }

      $payload = [PSCustomObject]@{
        active = $true
        trackChanged = ($null -ne $thumbB64)
        title = $title
        artist = $artist
        album = $album
        app = $app
        status = $chosenStatus
        posSec = $posSec
        durSec = $durSec
        thumbB64 = $thumbB64
        thumbMime = $thumbMime
      }
      [Console]::Out.WriteLine(($payload | ConvertTo-Json -Compress))
    } else {
      $lastTrackKey = ''
      [Console]::Out.WriteLine('{"active":false,"title":"","artist":"","album":"","app":"","status":"Stopped","posSec":0,"durSec":0}')
    }
  } catch {
    [Console]::Out.WriteLine('{"active":false,"title":"","artist":"","album":"","app":"","status":"Error","posSec":0,"durSec":0}')
  }

  Start-Sleep -Milliseconds 1000
}
