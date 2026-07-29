import vinext from "vinext";
import { defineConfig } from "vite";
import hostingConfig from "./.openai/hosting.json";
import { sites } from "./build/sites-vite-plugin";

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";

const { d1, r2 } = hostingConfig;
const isCloudflareDeploy =
  Boolean(process.env.CLOUDFLARE_ACCOUNT_ID || process.env.CLOUDFLARE_API_TOKEN || process.env.CLOUDFLARE_D1_DATABASE_ID);
const workerName = process.env.CLOUDFLARE_WORKER_NAME || "flowdesk-crm";
const databaseName = process.env.CLOUDFLARE_D1_DATABASE_NAME || "flowdesk-db";
const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID || SITE_CREATOR_PLACEHOLDER_DATABASE_ID;
const bucketName = process.env.CLOUDFLARE_R2_BUCKET_NAME || "flowdesk-files";

if (isCloudflareDeploy && databaseId === SITE_CREATOR_PLACEHOLDER_DATABASE_ID) {
  throw new Error("CLOUDFLARE_D1_DATABASE_ID nao foi configurado. Adicione o Database ID real nas variaveis do GitHub ou Cloudflare.");
}

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";

const canvasExclude = ["@xyflow/react"];
const canvasCjsDeps = [
  "use-sync-external-store",
  "use-sync-external-store/shim/with-selector.js",
  "@xyflow/react > zustand",
  "@xyflow/react > @xyflow/system",
  "@xyflow/react > classcat",
];

const localBindingConfig = {
  main: "./worker/index.ts",
  name: workerName,
  compatibility_flags: ["nodejs_compat"],
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: isCloudflareDeploy ? databaseName : "site-creator-d1",
          database_id: databaseId,
        },
      ]
    : [],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: isCloudflareDeploy ? bucketName : "site-creator-r2",
        },
      ]
    : [],
};

export default defineConfig(async () => {
  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= "false";
  process.env.WRANGLER_LOG_PATH ??= ".wrangler/logs";
  process.env.MINIFLARE_REGISTRY_PATH ??= ".wrangler/registry";

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: isCodexSeatbeltSandbox
      ? { watch: { useFsEvents: false, usePolling: true } }
      : undefined,
    // O React Flow precisa compartilhar a mesma instancia de React do vinext.
    // Sem isto o pre-bundling entrega uma segunda copia e os hooks quebram.
    resolve: { dedupe: ["react", "react-dom"] },
    // O React Flow fica fora do pre-bundling para nao trazer uma segunda copia
    // do React; suas dependencias CJS precisam ser convertidas para ESM a parte.
    environments: {
      client: { optimizeDeps: { exclude: canvasExclude, include: canvasCjsDeps } },
      ssr: { optimizeDeps: { exclude: canvasExclude, include: canvasCjsDeps } },
      rsc: { optimizeDeps: { exclude: canvasExclude, include: canvasCjsDeps } },
    },
    plugins: [
      vinext(),
      sites(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        config: localBindingConfig,
      }),
    ],
  };
});
