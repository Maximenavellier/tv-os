param(
  [ValidateSet('list-screens', 'move-window', 'focus-tv', 'media-key')]
  [string]$Action = 'list-screens',
  [string]$ProcessName = '',
  [string]$TitleMatch = '',
  [int]$TargetX = 0,
  [int]$TargetY = 0,
  [int]$TargetW = 1920,
  [int]$TargetH = 1080,
  [int]$WaitSeconds = 10,
  [ValidateSet('', 'playpause', 'next', 'prev', 'volup', 'voldown', 'mute')]
  [string]$Key = ''
)

$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName System.Windows.Forms
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public static class TvOsWin32 {
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

  [DllImport("user32.dll")]
  public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

  [DllImport("user32.dll")]
  public static extern bool IsWindowVisible(IntPtr hWnd);

  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

  [DllImport("user32.dll")]
  public static extern int GetWindowTextLength(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

  [DllImport("user32.dll")]
  public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

  [DllImport("user32.dll")]
  public static extern bool MoveWindow(IntPtr hWnd, int X, int Y, int nWidth, int nHeight, bool bRepaint);

  [DllImport("user32.dll")]
  public static extern bool SetForegroundWindow(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
}
"@

function Find-TargetWindow([string]$procPattern, [string]$titlePattern) {
  $matchingPids = New-Object System.Collections.Generic.HashSet[uint32]
  if ($procPattern) {
    Get-Process | Where-Object { $_.ProcessName -like "*$procPattern*" -and $_.Id -gt 0 } | ForEach-Object {
      [void]$matchingPids.Add([uint32]$_.Id)
    }
  }

  $found = [IntPtr]::Zero
  $callback = [TvOsWin32+EnumWindowsProc]{
    param([IntPtr]$hwnd, [IntPtr]$lParam)
    if (-not [TvOsWin32]::IsWindowVisible($hwnd)) { return $true }
    $len = [TvOsWin32]::GetWindowTextLength($hwnd)
    if ($len -le 0) { return $true }

    $sb = New-Object System.Text.StringBuilder ($len + 1)
    [void][TvOsWin32]::GetWindowText($hwnd, $sb, $sb.Capacity)
    $title = $sb.ToString()

    $pidOut = [uint32]0
    [void][TvOsWin32]::GetWindowThreadProcessId($hwnd, [ref]$pidOut)

    $procOk = (-not $procPattern) -or $matchingPids.Contains($pidOut)
    $titleOk = (-not $titlePattern) -or ($title -like "*$titlePattern*")
    if ($procOk -and $titleOk) {
      $script:foundHandle = $hwnd
      return $false
    }
    return $true
  }

  $script:foundHandle = [IntPtr]::Zero
  [void][TvOsWin32]::EnumWindows($callback, [IntPtr]::Zero)
  return $script:foundHandle
}

function Move-AndMaximize([IntPtr]$hwnd, [int]$x, [int]$y, [int]$w, [int]$h) {
  if ($hwnd -eq [IntPtr]::Zero) { return $false }
  # SW_RESTORE = 9, then MoveWindow onto target display, then SW_MAXIMIZE = 3
  [void][TvOsWin32]::ShowWindow($hwnd, 9)
  Start-Sleep -Milliseconds 120
  [void][TvOsWin32]::MoveWindow($hwnd, $x, $y, $w, $h, $true)
  Start-Sleep -Milliseconds 100
  [void][TvOsWin32]::ShowWindow($hwnd, 3)
  [void][TvOsWin32]::SetForegroundWindow($hwnd)
  return $true
}

if ($Action -eq 'list-screens') {
  $i = 0
  $screens = foreach ($s in [System.Windows.Forms.Screen]::AllScreens) {
    [PSCustomObject]@{
      index = $i
      device = $s.DeviceName
      primary = [bool]$s.Primary
      x = [int]$s.Bounds.X
      y = [int]$s.Bounds.Y
      w = [int]$s.Bounds.Width
      h = [int]$s.Bounds.Height
    }
    $i++
  }
  $arr = @($screens)
  if ($arr.Count -eq 1) {
    [Console]::Out.WriteLine("[" + ($arr[0] | ConvertTo-Json -Compress) + "]")
  } else {
    [Console]::Out.WriteLine(($arr | ConvertTo-Json -Compress))
  }
  exit 0
}

if ($Action -eq 'move-window') {
  $deadline = (Get-Date).AddSeconds([math]::Max(1, $WaitSeconds))
  $hwnd = [IntPtr]::Zero
  while ((Get-Date) -lt $deadline) {
    $hwnd = Find-TargetWindow -procPattern $ProcessName -titlePattern $TitleMatch
    if ($hwnd -ne [IntPtr]::Zero) { break }
    Start-Sleep -Milliseconds 300
  }
  if ($hwnd -ne [IntPtr]::Zero) {
    $ok = Move-AndMaximize $hwnd $TargetX $TargetY $TargetW $TargetH
    [Console]::Out.WriteLine((@{ ok = $ok } | ConvertTo-Json -Compress))
    exit 0
  }
  [Console]::Out.WriteLine('{"ok":false,"error":"Window not found"}')
  exit 0
}

if ($Action -eq 'focus-tv') {
  $hwnd = Find-TargetWindow -procPattern '' -titlePattern 'TV OS'
  if ($hwnd -ne [IntPtr]::Zero) {
    $ok = Move-AndMaximize $hwnd $TargetX $TargetY $TargetW $TargetH
    [Console]::Out.WriteLine((@{ ok = $ok } | ConvertTo-Json -Compress))
    exit 0
  }
  [Console]::Out.WriteLine('{"ok":false,"error":"TV OS window not found"}')
  exit 0
}

if ($Action -eq 'media-key') {
  $vkMap = @{
    playpause = 0xB3
    next      = 0xB0
    prev      = 0xB1
    volup     = 0xAF
    voldown   = 0xAE
    mute      = 0xAD
  }
  $vk = $vkMap[$Key]
  if ($vk) {
    [TvOsWin32]::keybd_event([byte]$vk, 0, 0, [UIntPtr]::Zero)
    Start-Sleep -Milliseconds 35
    [TvOsWin32]::keybd_event([byte]$vk, 0, 2, [UIntPtr]::Zero)
    [Console]::Out.WriteLine('{"ok":true}')
    exit 0
  }
  [Console]::Out.WriteLine('{"ok":false,"error":"Invalid media key"}')
  exit 1
}
