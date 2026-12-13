param(
  [ValidateRange(1,90)]
  [int]$Days = 30,
  [string]$OutputDirectory = ".\bybit-historical-klines"
)
$ErrorActionPreference = "Stop"
$BaseUrl = "https://api.bybit.tr/v5/market/kline"
$Symbols = @("BTCUSDT","ETHUSDT","SOLUSDT","BNBUSDT","XRPUSDT","ADAUSDT","DOGEUSDT","AVAXUSDT","LINKUSDT")
$IntervalMs = 900000
$NowMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$LastClosedOpen = [long]([math]::Floor($NowMs / $IntervalMs) * $IntervalMs - $IntervalMs)
$Expected = $Days * 96
$StartMs = [long]($LastClosedOpen - (($Expected - 1) * $IntervalMs))
New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
$Manifest = @()
foreach ($Symbol in $Symbols) {
  Write-Host "Downloading $Symbol ..."
  $Rows = @()
  $PageStart = $StartMs
  while ($PageStart -le $LastClosedOpen) {
    $PageEnd = [math]::Min($LastClosedOpen, $PageStart + (1000 * $IntervalMs) - $IntervalMs)
    $Query = "category=spot&symbol=$Symbol&interval=15&start=$PageStart&end=$PageEnd&limit=1000"
    $Uri = $BaseUrl + "?" + $Query
    $Response = Invoke-RestMethod -Uri $Uri -Method Get -TimeoutSec 30
    if ($Response.retCode -ne 0) {
      throw "Bybit API error for $Symbol : retCode=$($Response.retCode), retMsg=$($Response.retMsg)"
    }
    if ($null -eq $Response.result -or $null -eq $Response.result.list) {
      throw "Malformed Bybit response for $Symbol."
    }
    foreach ($Candle in $Response.result.list) {
      $OpenTime = [long]$Candle[0]
      if ($OpenTime -ge $PageStart -and $OpenTime -le $PageEnd) {
        $Rows += [pscustomobject]@{
          openTime = $OpenTime
          open = [double]$Candle[1]
          high = [double]$Candle[2]
          low = [double]$Candle[3]
          close = [double]$Candle[4]
          volume = [double]$Candle[5]
        }
      }
    }
    $PageStart = $PageEnd + $IntervalMs
    Start-Sleep -Milliseconds 150
  }
  $Rows = @($Rows | Sort-Object openTime)
  if ($Rows.Count -ne $Expected) {
    throw "$Symbol coverage incomplete: expected $Expected candles, received $($Rows.Count)."
  }
  for ($i = 0; $i -lt $Rows.Count; $i++) {
    $C = $Rows[$i]
    if ($C.openTime % $IntervalMs -ne 0 -or $C.open -le 0 -or $C.high -lt [math]::Max($C.open,$C.close) -or $C.low -gt [math]::Min($C.open,$C.close) -or $C.volume -lt 0) {
      throw "Invalid OHLCV candle for $Symbol at $($C.openTime)."
    }
    if ($i -gt 0 -and ($C.openTime - $Rows[$i-1].openTime) -ne $IntervalMs) {
      throw "Gap or duplicate candle detected for $Symbol."
    }
  }
  $CsvPath = Join-Path $OutputDirectory "$Symbol-spot-15m.csv"
  $Rows | Export-Csv -Path $CsvPath -NoTypeInformation -Encoding UTF8
  $Manifest += [pscustomobject]@{
    symbol = $Symbol
    category = "spot"
    intervalMinutes = 15
    days = $Days
    expectedCandles = $Expected
    actualCandles = $Rows.Count
    firstOpenTime = $Rows[0].openTime
    lastOpenTime = $Rows[-1].openTime
    file = [IO.Path]::GetFileName($CsvPath)
    status = "complete"
  }
  Write-Host "OK $Symbol $($Rows.Count)/$Expected"
}
$ManifestPath = Join-Path $OutputDirectory "manifest.json"
[pscustomobject]@{
  source = "Bybit V5 public market data via api.bybit.tr"
  generatedAtUtc = [DateTime]::UtcNow.ToString("o")
  days = $Days
  intervalMinutes = 15
  symbols = $Manifest
  allComplete = ($Manifest.Count -eq $Symbols.Count -and @($Manifest | Where-Object { $_.status -ne "complete" }).Count -eq 0)
} | ConvertTo-Json -Depth 6 | Set-Content -Path $ManifestPath -Encoding UTF8
$ZipPath = Join-Path (Get-Location) "bybit-historical-klines-$Days-days.zip"
if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }
Compress-Archive -Path (Join-Path $OutputDirectory "*") -DestinationPath $ZipPath -Force
Write-Host "Completed. Archive: $ZipPath"
