import { execFileSync } from "node:child_process";
import path from "node:path";
import { cloudflareNames, projectRoot } from "./cloudflare-env.mjs";

const { databaseName } = cloudflareNames();
const schemaPath = path.join(projectRoot, "db", "cloudflare-schema.sql");
const npxBinary = process.platform === "win32" ? "npx.cmd" : "npx";

execFileSync(
  npxBinary,
  ["wrangler", "d1", "execute", databaseName, "--remote", "--file", schemaPath],
  { cwd: projectRoot, stdio: "inherit" },
);
