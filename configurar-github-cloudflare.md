# Fluxo GitHub -> Cloudflare

Este fluxo deixa o FlowDesk funcionando assim:

1. Voce edita no VS Code, Codex ou Claude.
2. Voce envia as alteracoes para o GitHub.
3. O Cloudflare pega o codigo do GitHub.
4. O Cloudflare publica o CRM automaticamente.

## 1. Criar o repositorio no GitHub

Crie um repositorio no GitHub, por exemplo:

```text
flowdesk-crm
```

Depois envie esta pasta do projeto para esse repositorio.

Arquivos que nao devem ir para o GitHub ja estao protegidos no `.gitignore`, incluindo:

- `.env.cloudflare`
- `node_modules`
- `dist`
- `.wrangler`

## 2. Configurar o Cloudflare

No painel da Cloudflare:

1. Entre em **Workers & Pages**.
2. Abra o Worker do FlowDesk ou crie um novo Worker.
3. Va em **Settings**.
4. Entre em **Builds**.
5. Clique em **Connect Git Repository**.
6. Escolha o GitHub.
7. Selecione o repositorio `flowdesk-crm`.
8. Escolha a branch principal, normalmente `main`.

## 3. Configurar comandos de build

Use estes comandos no Cloudflare Workers Builds:

```text
Build command:
npm run build
```

```text
Deploy command:
npm run cf:deploy
```

O comando de deploy faz tres coisas:

- prepara a configuracao final do Worker;
- aplica as tabelas do D1;
- publica o Worker no Cloudflare.

## 4. Configurar variaveis no Cloudflare

No mesmo painel de Builds, adicione estas variaveis:

```env
CLOUDFLARE_WORKER_NAME=flowdesk-crm
CLOUDFLARE_D1_DATABASE_NAME=flowdesk-db
CLOUDFLARE_D1_DATABASE_ID=cole-o-id-real-do-d1
CLOUDFLARE_R2_BUCKET_NAME=flowdesk-files
```

O `CLOUDFLARE_D1_DATABASE_ID` precisa ser o ID real do banco D1.

Para encontrar:

1. Va em **Storage & databases**.
2. Entre em **D1**.
3. Abra o banco `flowdesk-db`.
4. Copie o ID do banco.

## 5. Fluxo diario depois de configurar

Depois da primeira configuracao, seu fluxo fica simples:

```text
Editar -> Salvar -> Enviar para GitHub -> Cloudflare publica sozinho
```

Voce nao precisa rodar `npm run cf:publish` toda vez.

Use `npm run cf:publish` apenas se quiser publicar manualmente pelo VS Code.

## 6. Conferencia importante

Se voce conectar em um Worker que ja existe, o nome no Cloudflare deve ser o mesmo usado aqui:

```text
flowdesk-crm
```

Se quiser outro nome, ajuste a variavel:

```env
CLOUDFLARE_WORKER_NAME=nome-do-seu-worker
```
