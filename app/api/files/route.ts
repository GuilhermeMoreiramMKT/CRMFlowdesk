import { env } from "cloudflare:workers";

const MAX_FILE_SIZE = 15 * 1024 * 1024;

function filesUnavailable() {
  return Response.json(
    { error: "Armazenamento de arquivos indisponível. Tente novamente depois que o site estiver publicado com R2." },
    { status: 503 },
  );
}

function safeFileName(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "arquivo";
}

export async function POST(request: Request) {
  try {
    if (!env.FILES) return filesUnavailable();

    const formData = await request.formData();
    const file = formData.get("file");
    const boardId = String(formData.get("boardId") ?? "board");
    const itemId = String(formData.get("itemId") ?? "item");
    const columnId = String(formData.get("columnId") ?? "file");

    if (!(file instanceof File)) {
      return Response.json({ error: "Arquivo é obrigatório." }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE) {
      return Response.json({ error: "Arquivo maior que 15 MB." }, { status: 413 });
    }

    const key = [
      "uploads",
      safeFileName(boardId),
      safeFileName(itemId),
      `${Date.now()}-${crypto.randomUUID()}-${safeFileName(columnId)}-${safeFileName(file.name)}`,
    ].join("/");

    await env.FILES.put(key, file.stream(), {
      httpMetadata: {
        contentType: file.type || "application/octet-stream",
        contentDisposition: `inline; filename="${safeFileName(file.name)}"`,
      },
      customMetadata: {
        originalName: file.name,
        boardId,
        itemId,
        columnId,
      },
    });

    return Response.json({
      file: {
        key,
        name: file.name,
        size: file.size,
        type: file.type || "application/octet-stream",
        url: `/api/files?key=${encodeURIComponent(key)}`,
        uploadedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado ao enviar arquivo.";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    if (!env.FILES) return filesUnavailable();

    const key = new URL(request.url).searchParams.get("key");
    if (!key) return Response.json({ error: "Chave do arquivo é obrigatória." }, { status: 400 });

    const object = await env.FILES.get(key);
    if (!object) return Response.json({ error: "Arquivo não encontrado." }, { status: 404 });

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("etag", object.httpEtag);
    headers.set("cache-control", "private, max-age=3600");
    headers.set("content-length", String(object.size));

    return new Response(object.body, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado ao baixar arquivo.";
    return Response.json({ error: message }, { status: 500 });
  }
}
