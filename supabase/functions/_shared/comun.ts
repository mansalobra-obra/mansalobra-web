import { createClient } from "npm:@supabase/supabase-js@2";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5";

export const REPO = "mansalobra-obra/mansalobra-web";
export const AUDIENCIA_OIDC = "mansalobra-app";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-secreto",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function claveServicio(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const nuevas = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const k = nuevas.default ?? Object.values(nuevas)[0];
    if (k) return k as string;
  } catch (_) { /* res */ }
  throw new Error("Falta la clau de servei");
}

export const admin = () =>
  createClient(Deno.env.get("SUPABASE_URL")!, claveServicio(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

export async function configGet(clave: string): Promise<string | null> {
  const { data, error } = await admin().rpc("config_privada_get", { p_clave: clave });
  if (error) throw error;
  return data as string | null;
}

export async function configSet(clave: string, valor: string) {
  const { error } = await admin().rpc("config_privada_set", { p_clave: clave, p_valor: valor });
  if (error) throw error;
}

/** Crides internes de la base de dades (trigger) amb el secret generat a la migració. */
export async function esInterno(req: Request): Promise<boolean> {
  const s = req.headers.get("x-secreto");
  if (!s) return false;
  const real = await configGet("secreto_interno");
  return !!real && s === real;
}

const JWKS = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks"));

/** Crides de GitHub Actions del repo de la web, amb el seu token OIDC (sense secrets guardats). */
export async function esGithubActions(req: Request): Promise<boolean> {
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: "https://token.actions.githubusercontent.com",
      audience: AUDIENCIA_OIDC,
    });
    return payload.repository === REPO;
  } catch (_) {
    return false;
  }
}

/** Usuari de l'app (membre de l'equip) a partir del seu JWT de Supabase. */
export async function miembro(req: Request): Promise<string | null> {
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!token) return null;
  const db = admin();
  const { data } = await db.auth.getUser(token);
  const email = data.user?.email?.toLowerCase();
  if (!email) return null;
  const { data: m } = await db.from("miembros").select("email").eq("email", email).eq("activo", true).maybeSingle();
  return m ? email : null;
}
