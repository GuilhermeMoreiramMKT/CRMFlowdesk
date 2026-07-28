import { getServerUser } from "../_auth";

export async function GET() {
  const user = await getServerUser();
  return Response.json({ user });
}
