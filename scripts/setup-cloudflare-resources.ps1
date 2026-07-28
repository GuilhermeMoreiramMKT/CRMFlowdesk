$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

$databaseName = "flowdesk-db"
$bucketName = "flowdesk-files"

Write-Host "Abrindo login da Cloudflare..." -ForegroundColor Cyan
npx.cmd wrangler login

Write-Host "Criando banco D1: $databaseName" -ForegroundColor Cyan
npx.cmd wrangler d1 create $databaseName

Write-Host "Criando bucket R2: $bucketName" -ForegroundColor Cyan
npx.cmd wrangler r2 bucket create $bucketName

Write-Host ""
Write-Host "Agora copie o database_id exibido acima e crie o arquivo .env.cloudflare com:" -ForegroundColor Yellow
Write-Host "CLOUDFLARE_D1_DATABASE_NAME=$databaseName"
Write-Host "CLOUDFLARE_D1_DATABASE_ID=cole-o-database-id-aqui"
Write-Host "CLOUDFLARE_R2_BUCKET_NAME=$bucketName"
Write-Host "CLOUDFLARE_WORKER_NAME=flowdesk-crm"
