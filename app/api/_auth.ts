import { headers } from "next/headers";

export type ServerRole = "owner" | "editor" | "viewer";

export type ServerUser = {
  email: string;
  name: string;
  role: ServerRole;
};

type WorkspaceLike = {
  memberRoles?: Record<string, ServerRole>;
  members?: string[];
};

export async function getServerUser(workspace?: WorkspaceLike | null): Promise<ServerUser> {
  const requestHeaders = await headers();
  const email = requestHeaders.get("oai-authenticated-user-email") ?? "demo@flowdesk.local";
  const encodedName = requestHeaders.get("oai-authenticated-user-full-name");
  const encoding = requestHeaders.get("oai-authenticated-user-full-name-encoding");
  const name =
    encodedName && encoding === "percent-encoded-utf-8"
      ? decodeURIComponent(encodedName)
      : email === "demo@flowdesk.local"
        ? "Usuário demo"
        : email;

  return {
    email,
    name,
    role: resolveRole(email, name, workspace),
  };
}

export function canWrite(role: ServerRole) {
  return role === "owner" || role === "editor";
}

export function canManage(role: ServerRole) {
  return role === "owner";
}

function resolveRole(email: string, name: string, workspace?: WorkspaceLike | null): ServerRole {
  if (email === "demo@flowdesk.local") return "owner";
  const storedRole = workspace?.memberRoles?.[email] ?? workspace?.memberRoles?.[name];
  if (storedRole) return storedRole;
  return workspace?.members?.includes(email) || workspace?.members?.includes(name) ? "editor" : "viewer";
}
