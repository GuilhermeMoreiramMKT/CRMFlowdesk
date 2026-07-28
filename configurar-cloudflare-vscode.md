# Publicar o FlowDesk no Cloudflare pelo VS Code

Este caminho usa Cloudflare Workers, D1 e R2:

- Workers: hospeda o CRM em um link.
- D1: salva quadros, preenchimentos e historico.
- R2: salva anexos/arquivos.

## 1. Abrir no VS Code

Abra esta pasta no VS Code:

`C:\Users\guiil\Documents\Codex\2026-07-15\sites-plugin-sites-openai-bundled-criar`

## 2. Fazer login e criar recursos

No terminal do VS Code, rode:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup-cloudflare-resources.ps1
```

O navegador vai abrir para login na Cloudflare. Depois o terminal vai criar:

- Banco D1: `flowdesk-db`
- Bucket R2: `flowdesk-files`

Se aparecer um `database_id`, você pode copiar. Se não copiar, tudo bem: o script de publicação agora tenta encontrar o ID automaticamente pelo nome do banco.

## 3. Criar o arquivo local de configuracao

Crie um arquivo chamado `.env.cloudflare` na raiz do projeto com:

```env
CLOUDFLARE_D1_DATABASE_NAME=flowdesk-db
CLOUDFLARE_D1_DATABASE_ID=cole-o-database-id-aqui
CLOUDFLARE_R2_BUCKET_NAME=flowdesk-files
CLOUDFLARE_WORKER_NAME=flowdesk-crm
```

Troque `cole-o-database-id-aqui` pelo ID real do D1. Se você não souber o ID, pode apagar essa linha e deixar só:

```env
CLOUDFLARE_D1_DATABASE_NAME=flowdesk-db
CLOUDFLARE_R2_BUCKET_NAME=flowdesk-files
CLOUDFLARE_WORKER_NAME=flowdesk-crm
```

Nesse caso, a publicação procura o banco `flowdesk-db` na sua conta Cloudflare e usa o ID correto automaticamente.

## 4. Publicar

No terminal do VS Code, rode:

```powershell
npm run cf:publish
```

Ou clique duas vezes no arquivo:

`publicar-cloudflare-vscode.bat`

Quando terminar, o terminal da Cloudflare vai mostrar o link publicado.

## 5. Depois da primeira publicacao

Nas proximas vezes, basta rodar:

```powershell
npm run cf:publish
```
