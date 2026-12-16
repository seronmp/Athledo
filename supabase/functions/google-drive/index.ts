import { admin, authUser, corsHeaders, json, returnUrl, validCode } from "../_shared/common.ts";

// Collega l'associazione a Google Drive (OAuth) e crea cartelle / carica PDF per conto dell'amministratore.
// Va pubblicata con --no-verify-jwt: il redirect di Google non porta un token Supabase.
// Le azioni POST verificano comunque l'utente e il suo ruolo di amministratore dell'associazione (tenant_key = codice).
const CLIENT_ID = Deno.env.get("GOOGLE_CLIENT_ID") ?? "";
const CLIENT_SECRET = Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "";
const REDIRECT_URI = Deno.env.get("GOOGLE_REDIRECT_URI") ?? "";
const STATE_SECRET = Deno.env.get("DRIVE_STATE_SECRET") ?? "";
const encoder = new TextEncoder();
const FILE_FIELDS = "id,name,webViewLink,webContentLink";
const DRIVE_ID = /^[A-Za-z0-9_-]{10,128}$/;

class DriveApiError extends Error {}

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));

async function hmacKey() {
  return await crypto.subtle.importKey("raw", encoder.encode(STATE_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function signState(payload: Record<string, unknown>): Promise<string> {
  const body = b64url(encoder.encode(JSON.stringify(payload)));
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(), encoder.encode(body)));
  return `${body}.${b64url(signature)}`;
}

async function readState(state: string): Promise<{ c: string; u: string; r: string } | null> {
  const [body, signature] = state.split(".");
  if (!body || !signature) return null;
  const valid = await crypto.subtle.verify("HMAC", await hmacKey(), fromB64url(signature), encoder.encode(body));
  if (!valid) return null;
  const payload = JSON.parse(new TextDecoder().decode(fromB64url(body)));
  return payload.e > Date.now() ? payload : null;
}

async function drive(action: string, userId: string, data: Record<string, unknown>) {
  const { data: result, error } = await admin.rpc("drive_interno", { p_azione: action, p_utente: userId, p_dati: data });
  if (error) throw error;
  return result;
}

async function googleToken(params: Record<string, string>) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, ...params }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw driveError("token", response, data);
  return data;
}

// Messaggio, codice HTTP e dettaglio completo di Google, per capire subito quale parametro e' invalido.
function driveError(step: string, response: Response, data: { error?: { message?: string } | string }): DriveApiError {
  const detail = typeof data.error === "object" ? data.error?.message : data.error;
  return new DriveApiError(
    `Google Drive (${step}): ${detail ?? "errore sconosciuto"} [HTTP ${response.status} ${response.statusText}] ` +
      JSON.stringify(data.error ?? data),
  );
}

async function createDriveFolder(accessToken: string, name: string, parentFolderId?: unknown) {
  const metadata: Record<string, unknown> = { name, mimeType: "application/vnd.google-apps.folder" };
  // Un parentFolderId vuoto o malformato non viene inviato a Google.
  if (typeof parentFolderId === "string" && DRIVE_ID.test(parentFolderId.trim())) metadata.parents = [parentFolderId.trim()];
  const response = await fetch(`https://www.googleapis.com/drive/v3/files?fields=${FILE_FIELDS}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(metadata),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw driveError("createFolder", response, data);
  return data as { id: string; name: string; webViewLink?: string };
}

function multipart(metadata: unknown, pdf: Uint8Array, boundary: string): Uint8Array {
  const head = encoder.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\nContent-Type: application/pdf\r\n\r\n`,
  );
  const tail = encoder.encode(`\r\n--${boundary}--`);
  const body = new Uint8Array(head.length + pdf.length + tail.length);
  body.set(head);
  body.set(pdf, head.length);
  body.set(tail, head.length + pdf.length);
  return body;
}

async function uploadPdfToDrive(accessToken: string, name: string, parentFolderId: string, pdf: Uint8Array) {
  const boundary = `athledo-${crypto.randomUUID()}`;
  const metadata: Record<string, unknown> = { name };
  if (DRIVE_ID.test(parentFolderId)) metadata.parents = [parentFolderId];
  const response = await fetch(`https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=${FILE_FIELDS}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": `multipart/related; boundary=${boundary}` },
    body: multipart(metadata, pdf, boundary),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw driveError("uploadPdf", response, data);
  return data as { id: string; name: string; webViewLink?: string; webContentLink?: string };
}

function safeName(text: unknown) {
  return String(text ?? "").replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 80) || "Dokument";
}

function decodePdf(base64: unknown): Uint8Array | null {
  if (typeof base64 !== "string" || base64.length > 6990508) return null;
  try {
    const bytes = Uint8Array.from(atob(base64.replace(/\s/g, "")), (char) => char.charCodeAt(0));
    const isPdf = String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";
    return isPdf && bytes.length <= 5 * 1024 * 1024 ? bytes : null;
  } catch {
    return null;
  }
}

async function callback(url: URL): Promise<Response> {
  const state = await readState(url.searchParams.get("state") ?? "");
  const back = state ? returnUrl(state.r) : null;
  if (!state || !back) return new Response("Ungueltige Anfrage", { status: 400 });
  const finish = (result: string, savedToDb: boolean) => {
    back.searchParams.set("drive", result);
    back.searchParams.set("saved_to_db", String(savedToDb));
    return Response.redirect(back.href, 302);
  };
  const code = url.searchParams.get("code");
  if (!code) return finish("abgebrochen", false);
  try {
    const tokens = await googleToken({ code, grant_type: "authorization_code", redirect_uri: REDIRECT_URI });
    const info = await (await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    })).json().catch(() => ({}));
    const folder = await createDriveFolder(tokens.access_token, "Athledo - Aerztliche Atteste");
    // Upsert sempre; se Google non rinvia il refresh_token resta quello gia' salvato (altrimenti il salvataggio fallisce).
    await drive("salva", state.u, {
      codice: state.c,
      refresh_token: tokens.refresh_token ?? null,
      cartella_id: folder.id,
      email: typeof info.email === "string" ? info.email : "",
    });
    return finish("ok", true);
  } catch (error) {
    console.error("google-drive callback fallito:", error);
    return finish("fehler", false);
  }
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET") return await callback(url);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { ok: false, error: "method" }, 405);
  if (!CLIENT_ID || !CLIENT_SECRET || !REDIRECT_URI || !STATE_SECRET) return json(req, { ok: false, error: "config" }, 500);

  const userId = await authUser(req);
  if (!userId) return json(req, { ok: false, error: "auth" }, 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json(req, { ok: false, error: "body" }, 400);
  }
  const action = body.azione ?? body.action;
  const codice = body.codice ?? body.tenant_key;
  if (!validCode(codice)) return json(req, { ok: false, error: "codice" }, 400);

  try {
    if (action === "stato") return json(req, { ok: true, ...(await drive("stato", userId, { codice })) });

    if (action === "collega") {
      const ritorno = returnUrl(body.ritorno);
      if (!ritorno) return json(req, { ok: false, error: "ritorno" }, 400);
      await drive("stato", userId, { codice });
      const state = await signState({ c: codice, u: userId, r: ritorno.href, e: Date.now() + 10 * 60 * 1000 });
      const params = new URLSearchParams({
        client_id: CLIENT_ID, redirect_uri: REDIRECT_URI, response_type: "code",
        scope: "https://www.googleapis.com/auth/drive.file openid email",
        access_type: "offline", prompt: "consent", state,
      });
      return json(req, { ok: true, url: `https://accounts.google.com/o/oauth2/v2/auth?${params}` });
    }

    if (action === "scollega") {
      const result = await drive("scollega", userId, { codice });
      if (result.refresh_token) {
        await fetch("https://oauth2.googleapis.com/revoke", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ token: result.refresh_token }),
        }).catch(() => undefined);
      }
      return json(req, { ok: true });
    }

    if (action === "create-folder") {
      const name = typeof body.folderName === "string" ? body.folderName.trim() : "";
      if (!name || name.length > 100) return json(req, { ok: false, error: "folderName" }, 400);
      const saveAs = body.saveAs === "certificates" || body.saveAs === "receipts" ? body.saveAs : null;
      const link = await drive("token", userId, { codice });
      const tokens = await googleToken({ refresh_token: link.refresh_token, grant_type: "refresh_token" });
      const folder = await createDriveFolder(tokens.access_token, name, body.parentFolderId);
      if (saveAs) await drive("salva_cartella", userId, { codice, tipo: saveAs, cartella_id: folder.id });
      return json(req, { ok: true, folder });
    }

    if (action === "upload-pdf") {
      const pdf = decodePdf(body.base64Pdf);
      if (!pdf) return json(req, { ok: false, error: "base64Pdf" }, 400);
      const link = await drive("token", userId, { codice });
      const folderType = body.folderType === "receipts" ? "receipts" : "certificates";
      const folderId = typeof body.folderId === "string" && DRIVE_ID.test(body.folderId.trim())
        ? body.folderId.trim()
        : (folderType === "receipts" ? link.cartella_ricevute_id : link.cartella_id);
      if (!folderId) return json(req, { ok: false, error: "Zielordner fehlt: zuerst create-folder ausfuehren" }, 409);
      const tokens = await googleToken({ refresh_token: link.refresh_token, grant_type: "refresh_token" });
      const name = `${safeName(String(body.fileName ?? "").replace(/\.pdf$/i, ""))}.pdf`;
      return json(req, { ok: true, file: await uploadPdfToDrive(tokens.access_token, name, folderId, pdf) });
    }

    if (action === "carica") {
      const id = Number(body.id);
      if (!Number.isInteger(id) || id <= 0) return json(req, { ok: false, error: "id" }, 400);
      const cert = await drive("certificato", userId, { codice, id });
      if (cert.drive_file_id) return json(req, { ok: true });
      const link = await drive("token", userId, { codice });
      const tokens = await googleToken({ refresh_token: link.refresh_token, grant_type: "refresh_token" });
      const pdf = decodePdf(cert.pdf);
      if (!pdf) return json(req, { ok: false, error: "pdf" }, 422);
      const file = await uploadPdfToDrive(tokens.access_token, `${safeName(cert.atleta)} - ${cert.scadenza}.pdf`, link.cartella_id, pdf);
      await drive("segna", userId, { codice, id, drive_file_id: file.id });
      return json(req, { ok: true });
    }
  } catch (error) {
    if (error instanceof DriveApiError) {
      console.error("google-drive:", error.message);
      return json(req, { ok: false, error: error.message }, 502);
    }
    const message = String((error as { message?: unknown })?.message ?? "");
    if (message.includes("Accesso non autorizzato") || message.includes("Drive non collegato")) {
      return json(req, { ok: false, error: message }, 403);
    }
    console.error("google-drive fallito:", error);
    return json(req, { ok: false, error: "server" }, 500);
  }
  return json(req, { ok: false, error: "azione" }, 400);
});
