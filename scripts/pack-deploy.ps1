param(
  [switch]$IncludeData
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$root = Split-Path -Parent $PSScriptRoot
$zipPath = Join-Path $root 'christmas-town-deploy.zip'
$stageDir = Join-Path $env:TEMP ("christmas-town-stage-" + [Guid]::NewGuid().ToString('N'))

try {
  New-Item -ItemType Directory -Path $stageDir -Force | Out-Null

  $rootFiles = @(
    'Dockerfile',
    '.dockerignore',
    '.env.example',
    'package.json',
    'package-lock.json',
    'index.html',
    'tsconfig.json',
    'tsconfig.server.json',
    'vite.config.ts'
  )

  foreach ($f in $rootFiles) {
    $src = Join-Path $root $f
    if (-not (Test-Path $src)) {
      throw "Missing required file: $src"
    }
    Copy-Item -Path $src -Destination (Join-Path $stageDir $f) -Force
  }

  $dirs = @('src', 'server', 'supabase')
  if ($IncludeData -and (Test-Path (Join-Path $root 'data'))) {
    $dirs += 'data'
  }

  foreach ($d in $dirs) {
    $srcDir = Join-Path $root $d
    $dstDir = Join-Path $stageDir $d
    Copy-Item -Path $srcDir -Destination $dstDir -Recurse -Force
  }

  if (Test-Path $zipPath) {
    Remove-Item -Path $zipPath -Force
  }

  # Use ZipArchive with POSIX forward slashes so Linux cloud builders extract cleanly
  $zip = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
  try {
    $resolvedStage = (Get-Item $stageDir).FullName.TrimEnd('\')
    $basePrefix = $resolvedStage + '\'
    $allFiles = Get-ChildItem -Path $resolvedStage -Recurse -File -Force
    foreach ($file in $allFiles) {
      $full = $file.FullName
      if (-not $full.StartsWith($basePrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "Unexpected path outside staging dir: $full (prefix: $basePrefix)"
      }
      $relPath = $full.Substring($basePrefix.Length).Replace('\', '/')
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
        $zip,
        $full,
        $relPath,
        [System.IO.Compression.CompressionLevel]::Optimal
      ) | Out-Null
    }
  } finally {
    $zip.Dispose()
  }

  # Sanity-verify key entries inside the generated archive
  $verify = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
  try {
    $entryNames = $verify.Entries.FullName
    foreach ($req in @('Dockerfile', 'package.json', 'package-lock.json', 'index.html')) {
      if ($entryNames -notcontains $req) {
        throw "Zip verification failed: missing entry '$req'"
      }
    }
  } finally {
    $verify.Dispose()
  }

  $info = Get-Item $zipPath
  $sizeMb = [Math]::Round($info.Length / 1MB, 2)
  $sizeKb = [Math]::Round($info.Length / 1KB, 1)
  Write-Output "Created: $zipPath ($sizeKb KB / $sizeMb MB)"
  if ($IncludeData) {
    Write-Output "Included local ./data directory."
  } else {
    Write-Output "Excluded local ./data directory (pass -IncludeData to bundle it)."
  }
} finally {
  if (Test-Path $stageDir) {
    Remove-Item -Path $stageDir -Recurse -Force
  }
}
