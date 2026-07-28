import { env } from "cloudflare:workers";
import { getServerUser } from "../_auth";

function databaseUnavailable() {
  return Response.json({ error: "Colaboração indisponível sem banco D1." }, { status: 503 });
}

async function ensureSchema() {
  if (!env.DB) return false;
  await env.DB.batch([
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS presence_states (email TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, board_id TEXT NOT NULL, last_seen TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)",
    ),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS presence_states_last_seen_idx ON presence_states (last_seen)"),
  ]);
  return true;
}

export async function GET() {
  try {
    if (!(await ensureSchema())) return databaseUnavailable();
    const rows = await env.DB.prepare(
      "SELECT email, name, role, board_id, last_seen FROM presence_states WHERE datetime(last_seen) >= datetime('now', '-2 minutes') ORDER BY last_seen DESC",
    ).all<{ email: string; name: string; role: string; board_id: string; last_seen: string }>();

    return Response.json({ users: rows.results ?? [] });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado ao carregar presença.";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!(await ensureSchema())) return databaseUnavailable();
    const user = await getServerUser();
    const payload = (await request.json().catch(() => ({}))) as { boardId?: string };
    const boardId = payload.boardId ?? "workspace";

    await env.DB.prepare(
      "INSERT INTO presence_states (email, name, role, board_id, last_seen) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(email) DO UPDATE SET name = excluded.name, role = excluded.role, board_id = excluded.board_id, last_seen = CURRENT_TIMESTAMP",
    )
      .bind(user.email, user.name, user.role, boardId)
      .run();

    return Response.json({ ok: true, user });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado ao atualizar presença.";
    return Response.json({ error: message }, { status: 500 });
  }
}
