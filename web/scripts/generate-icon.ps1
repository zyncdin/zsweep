# Exports the Farcaster app icon (public/icon-1024.png) as a 1024x1024 PNG with NO alpha channel,
# rendered from the /api/icon route. Farcaster rejects icons with transparency.
#
# Usage (from web/): start the app (`bun run dev` or `bun run start`), then:
#   pwsh scripts/generate-icon.ps1 [-BaseUrl http://localhost:3000]
param([string]$BaseUrl = 'http://localhost:3000')

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$tmp = [System.IO.Path]::GetTempFileName()
$out = Join-Path $PSScriptRoot '..\public\icon-1024.png'
try {
  Invoke-WebRequest -Uri "$BaseUrl/api/icon" -OutFile $tmp
  $src = [System.Drawing.Image]::FromFile($tmp)
  try {
    if ($src.Width -ne 1024 -or $src.Height -ne 1024) { throw "Expected 1024x1024, got $($src.Width)x$($src.Height)" }
    $rgb = New-Object System.Drawing.Bitmap 1024, 1024, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $g = [System.Drawing.Graphics]::FromImage($rgb)
    $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#120F1D'))
    $g.DrawImage($src, 0, 0, 1024, 1024)
    $g.Dispose()
    $rgb.Save([System.IO.Path]::GetFullPath($out), [System.Drawing.Imaging.ImageFormat]::Png)
    $rgb.Dispose()
  } finally { $src.Dispose() }
  Write-Host "Wrote $([System.IO.Path]::GetFullPath($out)) (1024x1024, 24bpp RGB, no alpha)"
} finally { Remove-Item $tmp -ErrorAction SilentlyContinue }
