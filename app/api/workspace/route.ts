import { env } from "cloudflare:workers";
import { canWrite, getServerUser } from "../_auth";

const WORKSPACE_ID = "default";

function databaseUnavailable() {
  return Response.json(
    { error: "Banco D1 indisponível. A aplicação continuará usando o cache local do navegador." },
    { status: 503 },
  );
}

async function ensureSchema() {
  if (!env.DB) return false;
  await env.DB.batch([
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS workspace_states (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
    ),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS workspace_states_updated_at_idx ON workspace_states (updated_at)"),
  ]);
  return true;
}

async function loadWorkspaceRow() {
  return env.DB.prepare("SELECT data, updated_at FROM workspace_states WHERE id = ?")
    .bind(WORKSPACE_ID)
    .first<{ data: string; updated_at: string }>();
}

export async function GET() {
  try {
    if (!(await ensureSchema())) return databaseUnavailable();
    const row = await loadWorkspaceRow();
    const workspace = row ? JSON.parse(row.data) : null;
    const user = await getServerUser(workspace);

    return Response.json({
      workspace,
      updatedAt: row?.updated_at ?? null,
      user,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado ao carregar workspace.";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    if (!(await ensureSchema())) return databaseUnavailable();
    const currentRow = await loadWorkspaceRow();
    const currentWorkspace = currentRow ? JSON.parse(currentRow.data) : null;
    const user = await getServerUser(currentWorkspace);
    if (!canWrite(user.role)) {
      return Response.json({ error: "Seu papel atual permite apenas visualizar este workspace." }, { status: 403 });
    }

    const payload = (await request.json()) as { workspace?: unknown };
    if (!payload.workspace || typeof payload.workspace !== "object") {
      return Response.json({ error: "workspace é obrigatório." }, { status: 400 });
    }

    const data = JSON.stringify(payload.workspace);
    await env.DB.prepare(
      "INSERT INTO workspace_states (id, data, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = CURRENT_TIMESTAMP",
    )
      .bind(WORKSPACE_ID, data)
      .run();

    return Response.json({ ok: true, user, updatedAt: new Date().toISOString() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado ao salvar workspace.";
    return Response.json({ error: message }, { status: 500 });
  }
}
