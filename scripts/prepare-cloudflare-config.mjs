import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { cloudflareNames, projectRoot } from "./cloudflare-env.mjs";

const PLACEHOLDER_DATABASE_ID = "00000000-0000-4000-8000-000000000000";
const wranglerConfigPath = path.join(projectRoot, "dist", "server", "wrangler.json");

function isRealDatabaseId(value) {
  return Boolean(value && value !== PLACEHOLDER_DATABASE_ID && /^[0-9a-fA-F-]{36}$/.test(value));
}

function findDatabaseIdByName(databaseName) {
  const npxBinary = process.platform === "win32" ? "npx.cmd" : "npx";
  try {
    const output = execFileSync(npxBinary, ["wrangler", "d1", "list", "--json"], {
      cwd: projectRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const databases = JSON.parse(output);
    const database = databases.find((candidate) => candidate.name === databaseName);
    return database?.uuid || database?.database_id || database?.id || "";
  } catch {
    return "";
  }
}

if (!fs.existsSync(wranglerConfigPath)) {
  throw new Error("Build ainda nao foi gerado. Rode npm run build antes de preparar o deploy.");
}

const config = JSON.parse(fs.readFileSync(wranglerConfigPath, "utf8"));
const { workerName, databaseName, databaseId, bucketName } = cloudflareNames();
const currentDatabaseId = config.d1_databases?.[0]?.database_id;
const resolvedDatabaseId = isRealDatabaseId(databaseId)
  ? databaseId
  : isRealDatabaseId(currentDatabaseId)
    ? currentDatabaseId
    : findDatabaseIdByName(databaseName);

if (!resolvedDatabaseId) {
  throw new Error(
    [
      "Falta o ID do banco D1.",
      "No Cloudflare, adicione a variavel CLOUDFLARE_D1_DATABASE_ID no Build.",
      "No VS Code, coloque esse valor no arquivo .env.cloudflare.",
    ].join(" "),
  );
}

config.name = workerName;
config.d1_databases = [
  {
    binding: "DB",
    database_name: databaseName,
    database_id: resolvedDatabaseId,
  },
];
config.r2_buckets = [
  {
    binding: "FILES",
    bucket_name: bucketName,
  },
];

fs.writeFileSync(wranglerConfigPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");
console.log(`Configuracao Cloudflare pronta para ${workerName}.`);
