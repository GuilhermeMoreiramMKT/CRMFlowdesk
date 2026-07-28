import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function loadCloudflareEnv() {
  const envPath = path.join(projectRoot, ".env.cloudflare");
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const [key, ...valueParts] = trimmed.split("=");
    const value = valueParts.join("=").trim();
    if (!process.env[key.trim()]) process.env[key.trim()] = value;
  }
}

export function cloudflareNames() {
  loadCloudflareEnv();

  return {
    workerName: process.env.CLOUDFLARE_WORKER_NAME || "flowdesk-crm",
    databaseName: process.env.CLOUDFLARE_D1_DATABASE_NAME || "flowdesk-db",
    databaseId: process.env.CLOUDFLARE_D1_DATABASE_ID || "",
    bucketName: process.env.CLOUDFLARE_R2_BUCKET_NAME || "flowdesk-files",
  };
}
