$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

function Invoke-Checked {
  param(
    [Parameter(Mandatory = $true)]
    [scriptblock]$Command,
    [Parameter(Mandatory = $true)]
    [string]$ErrorMessage
  )

  & $Command
  if ($LASTEXITCODE -ne 0) {
    throw $ErrorMessage
  }
}

function Resolve-D1DatabaseId {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Name,
    [string]$ConfiguredId
  )

  if ($ConfiguredId -and $ConfiguredId -match "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$") {
    return $ConfiguredId
  }

  Write-Host "Buscando ID do banco D1 '$Name' automaticamente..." -ForegroundColor Cyan
  $json = npx.cmd wrangler d1 list --json
  if ($LASTEXITCODE -ne 0) {
    throw "Nao foi possivel listar os bancos D1. Confirme o login com: npx wrangler login"
  }

  $databases = $json | ConvertFrom-Json
  $database = @($databases | Where-Object { $_.name -eq $Name }) | Select-Object -First 1
  if (!$database) {
    throw "Banco D1 '$Name' nao encontrado. Crie com: npx wrangler d1 create $Name"
  }

  $resolvedId = if ($database.uuid) { $database.uuid } elseif ($database.database_id) { $database.database_id } else { $database.id }
  if (!$resolvedId) {
    throw "Nao consegui identificar o ID do banco D1 '$Name'."
  }

  return $resolvedId
}

$envPath = Join-Path $projectRoot ".env.cloudflare"
if (Test-Path -LiteralPath $envPath) {
  Get-Content -LiteralPath $envPath | ForEach-Object {
    $line = $_.Trim()
    if (!$line -or $line.StartsWith("#") -or !$line.Contains("=")) { return }
    $parts = $line.Split("=", 2)
    [Environment]::SetEnvironmentVariable($parts[0].Trim(), $parts[1].Trim(), "Process")
  }
}

$workerName = if ($env:CLOUDFLARE_WORKER_NAME) { $env:CLOUDFLARE_WORKER_NAME } else { "flowdesk-crm" }
$databaseName = if ($env:CLOUDFLARE_D1_DATABASE_NAME) { $env:CLOUDFLARE_D1_DATABASE_NAME } else { "flowdesk-db" }
$databaseId = Resolve-D1DatabaseId -Name $databaseName -ConfiguredId $env:CLOUDFLARE_D1_DATABASE_ID
$bucketName = if ($env:CLOUDFLARE_R2_BUCKET_NAME) { $env:CLOUDFLARE_R2_BUCKET_NAME } else { "flowdesk-files" }

Write-Host "Gerando build do FlowDesk..." -ForegroundColor Cyan
Invoke-Checked -Command { npm.cmd run build } -ErrorMessage "Build falhou. Corrija o erro acima antes de publicar."

$wranglerConfigPath = Join-Path $projectRoot "dist\server\wrangler.json"
$config = Get-Content -LiteralPath $wranglerConfigPath -Raw | ConvertFrom-Json
$config.name = $workerName
$config.d1_databases = @(
  @{
    binding = "DB"
    database_name = $databaseName
    database_id = $databaseId
  }
)
$config.r2_buckets = @(
  @{
    binding = "FILES"
    bucket_name = $bucketName
  }
)
$config | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $wranglerConfigPath -Encoding UTF8

Write-Host "Aplicando tabelas no banco D1..." -ForegroundColor Cyan
$schemaPath = Join-Path $projectRoot "db\cloudflare-schema.sql"
Invoke-Checked -Command { npx.cmd wrangler d1 execute $databaseName --remote --file $schemaPath } -ErrorMessage "Nao foi possivel aplicar as tabelas no D1."

Write-Host "Publicando no Cloudflare Workers..." -ForegroundColor Cyan
Invoke-Checked -Command { npx.cmd wrangler deploy --config $wranglerConfigPath } -ErrorMessage "Deploy no Cloudflare falhou. Veja o erro acima."

Write-Host ""
Write-Host "Publicacao concluida. O link apareceu acima no retorno do Cloudflare." -ForegroundColor Green
